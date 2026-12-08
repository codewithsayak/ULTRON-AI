import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  isAbortError,
  streamChat,
  type ChatMessage,
  type ProviderSettings,
} from "./ai/providers";
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from "./personas";
import type {
  AppearanceConfig,
  BehaviorConfig,
  ChatTurn,
  Conversation,
  Persona,
  ProviderConfig,
  TelemetryRun,
  ViewId,
} from "./types";
import { estimateTokens, titleFrom, uid } from "./utils";

interface Toast {
  id: string;
  title: string;
  description?: string;
  variant: "info" | "success" | "error";
}

interface Runtime {
  isStreaming: boolean;
  activeConversationId: string | null;
  streamingTurnId: string | null;
  startedAt: number | null;
  firstTokenAt: number | null;
  error: string | null;
}

type AbortStore = { abort: AbortController | null };
const abortHolder: AbortStore = { abort: null };

interface UltronState {
  view: ViewId;
  conversations: Conversation[];
  activeId: string | null;
  personas: Persona[];
  activePersonaId: string;
  provider: ProviderConfig;
  appearance: AppearanceConfig;
  behavior: BehaviorConfig;
  telemetry: TelemetryRun[];
  runtime: Runtime;
  toasts: Toast[];

  setView: (view: ViewId) => void;
  newConversation: () => void;
  selectConversation: (id: string) => void;
  deleteConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  togglePin: (id: string) => void;
  clearAllConversations: () => void;

  send: (text: string) => Promise<void>;
  regenerate: () => Promise<void>;
  stop: () => void;

  setProvider: (patch: Partial<ProviderConfig>) => void;
  setAppearance: (patch: Partial<AppearanceConfig>) => void;
  setBehavior: (patch: Partial<BehaviorConfig>) => void;
  setActivePersona: (id: string) => void;
  addPersona: (persona: Omit<Persona, "id" | "builtIn">) => void;
  updatePersona: (id: string, patch: Partial<Persona>) => void;
  deletePersona: (id: string) => void;

  pushToast: (toast: Omit<Toast, "id">) => void;
  dismissToast: (id: string) => void;
}

const initialState = {
  view: "console" as ViewId,
  conversations: [] as Conversation[],
  activeId: null as string | null,
  personas: BUILT_IN_PERSONAS,
  activePersonaId: DEFAULT_PERSONA_ID,
  provider: {
    kind: "demo" as const,
    baseUrl: "http://127.0.0.1:11434",
    model: "llama3.2",
    apiKey: "",
    systemPrompt: "",
  },
  appearance: {
    accent: "plasma" as const,
    density: "comfortable" as const,
    ambience: true,
    scanlines: true,
    typewriter: true,
    sound: false,
  },
  behavior: {
    streamResponse: true,
    autoTitle: true,
    keepHistory: true,
    maxContextMessages: 16,
    temperature: 0.7,
  },
  telemetry: [] as TelemetryRun[],
  runtime: {
    isStreaming: false,
    activeConversationId: null,
    streamingTurnId: null,
    startedAt: null,
    firstTokenAt: null,
    error: null,
  } as Runtime,
  toasts: [] as Toast[],
};

export const useUltron = create<UltronState>()(
  persist(
    (set, get) => ({
      ...initialState,

      setView: (view) => set({ view }),

      newConversation: () =>
        set((s) => ({
          view: "console",
          activeId: null,
          runtime: { ...s.runtime, error: null },
        })),

      selectConversation: (id) => set({ activeId: id, view: "console" }),

      deleteConversation: (id) =>
        set((s) => {
          const conversations = s.conversations.filter((c) => c.id !== id);
          return {
            conversations,
            activeId: s.activeId === id ? null : s.activeId,
          };
        }),

      renameConversation: (id, title) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === id ? { ...c, title: title.trim() || "Untitled transmission" } : c,
          ),
        })),

      togglePin: (id) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === id ? { ...c, pinned: !c.pinned } : c,
          ),
        })),

      clearAllConversations: () => set({ conversations: [], activeId: null }),

      send: async (text) => {
        const content = text.trim();
        if (!content) return;
        if (get().runtime.isStreaming) return;

        const { activeId, personas, activePersonaId, provider, behavior, conversations } = get();
        const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];

        // Resolve or create the active conversation.
        let conversation = activeId ? conversations.find((c) => c.id === activeId) : undefined;
        let nextConversations = conversations;

        const userTurn: ChatTurn = {
          id: uid("turn"),
          role: "user",
          content,
          ts: Date.now(),
          tokens: estimateTokens(content),
        };

        if (!conversation) {
          conversation = {
            id: uid("conv"),
            title: behavior.autoTitle ? titleFrom(content) : "New transmission",
            personaId: persona.id,
            messages: [],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          nextConversations = [conversation, ...nextConversations];
        }

        conversation = {
          ...conversation,
          title:
            behavior.autoTitle && conversation.messages.length === 0
              ? titleFrom(content)
              : conversation.title,
          messages: [...conversation.messages, userTurn],
          updatedAt: Date.now(),
        };
        nextConversations = nextConversations.map((c) =>
          c.id === conversation!.id ? conversation! : c,
        );

        const assistantTurn: ChatTurn = {
          id: uid("turn"),
          role: "assistant",
          content: "",
          ts: Date.now(),
          model: provider.kind === "demo" ? "ultron-demo" : provider.model,
        };
        conversation = {
          ...conversation,
          messages: [...conversation.messages, assistantTurn],
        };
        nextConversations = nextConversations.map((c) =>
          c.id === conversation!.id ? conversation! : c,
        );

        set({
          conversations: nextConversations,
          activeId: conversation.id,
          runtime: {
            isStreaming: true,
            activeConversationId: conversation.id,
            streamingTurnId: assistantTurn.id,
            startedAt: performance.now(),
            firstTokenAt: null,
            error: null,
          },
        });

        await runCompletion(get, set);

        // Persist final state of the turn.
        void behavior;
      },

      regenerate: async () => {
        const { activeId, conversations, runtime } = get();
        if (!activeId || runtime.isStreaming) return;
        const conv = conversations.find((c) => c.id === activeId);
        if (!conv) return;

        // Drop trailing assistant turns, keep the last user message.
        const msgs = [...conv.messages];
        while (msgs.length && msgs[msgs.length - 1].role === "assistant") msgs.pop();
        if (!msgs.length) return;

        const assistantTurn: ChatTurn = {
          id: uid("turn"),
          role: "assistant",
          content: "",
          ts: Date.now(),
          model:
            get().provider.kind === "demo" ? "ultron-demo" : get().provider.model,
        };

        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === activeId
              ? { ...c, messages: [...msgs, assistantTurn], updatedAt: Date.now() }
              : c,
          ),
          runtime: {
            isStreaming: true,
            activeConversationId: activeId,
            streamingTurnId: assistantTurn.id,
            startedAt: performance.now(),
            firstTokenAt: null,
            error: null,
          },
        }));

        await runCompletion(get, set);
      },

      stop: () => {
        abortHolder.abort?.abort();
      },

      setProvider: (patch) => set((s) => ({ provider: { ...s.provider, ...patch } })),
      setAppearance: (patch) => set((s) => ({ appearance: { ...s.appearance, ...patch } })),
      setBehavior: (patch) => set((s) => ({ behavior: { ...s.behavior, ...patch } })),

      setActivePersona: (id) => set({ activePersonaId: id }),

      addPersona: (persona) =>
        set((s) => ({
          personas: [...s.personas, { ...persona, id: uid("persona"), builtIn: false }],
        })),

      updatePersona: (id, patch) =>
        set((s) => ({
          personas: s.personas.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),

      deletePersona: (id) =>
        set((s) => {
          const personas = s.personas.filter((p) => p.id !== id || p.builtIn);
          return {
            personas,
            activePersonaId:
              s.activePersonaId === id ? DEFAULT_PERSONA_ID : s.activePersonaId,
          };
        }),

      pushToast: (toast) => {
        const id = uid("toast");
        set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
        setTimeout(() => get().dismissToast(id), 4200);
      },

      dismissToast: (id) =>
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: "ultron-console-v1",
      version: 1,
      partialize: (state) => ({
        conversations: state.conversations,
        activeId: state.activeId,
        personas: state.personas,
        activePersonaId: state.activePersonaId,
        provider: state.provider,
        appearance: state.appearance,
        behavior: state.behavior,
        telemetry: state.telemetry.slice(0, 200),
      }),
    },
  ),
);

/* ------------------------------------------------------------------ */
/*  Streaming orchestration                                            */
/* ------------------------------------------------------------------ */

type Getter = () => UltronState;
type Setter = (
  partial:
    | Partial<UltronState>
    | ((s: UltronState) => Partial<UltronState>),
) => void;

async function runCompletion(get: Getter, set: Setter) {
  const state = get();
  const { activeId, provider, behavior, personas, activePersonaId } = state;
  const conversation = state.conversations.find((c) => c.id === activeId);
  if (!conversation) return;

  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const streamingTurnId = state.runtime.streamingTurnId;

  const systemPrompt = [persona.systemPrompt, provider.systemPrompt]
    .filter(Boolean)
    .join("\n\n");

  const history = conversation.messages
    .filter((m) => m.id !== streamingTurnId && m.role !== "system" && !m.error)
    .slice(-behavior.maxContextMessages)
    .map<ChatMessage>((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    }));

  const payload: ChatMessage[] = [
    ...(systemPrompt ? [{ role: "system" as const, content: systemPrompt }] : []),
    ...history,
  ];

  const settings: ProviderSettings = {
    kind: provider.kind,
    baseUrl: provider.baseUrl,
    model: provider.model,
    apiKey: provider.apiKey,
  };

  const controller = new AbortController();
  abortHolder.abort = controller;

  const promptText = payload.map((m) => m.content).join("\n");
  const promptTokens = estimateTokens(promptText);
  let firstTokenAt: number | null = null;
  let acc = "";

  const patchTurn = (patch: Partial<ChatTurn>) => {
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id !== activeId
          ? c
          : {
              ...c,
              updatedAt: Date.now(),
              messages: c.messages.map((m) =>
                m.id === streamingTurnId ? { ...m, ...patch } : m,
              ),
            },
      ),
    }));
  };

  try {
    await streamChat(settings, payload, {
      signal: controller.signal,
      onToken: (token) => {
        if (firstTokenAt === null) {
          firstTokenAt = performance.now();
          set((s) => ({
            runtime: { ...s.runtime, firstTokenAt: performance.now() },
          }));
        }
        acc += token;
        patchTurn({ content: acc });
      },
      onDone: () => {
        finalize(true);
      },
      onError: (err) => {
        throw err;
      },
    });
  } catch (err) {
    if (isAbortError(err)) {
      patchTurn({
        content: acc || "*(generation stopped)*",
        aborted: true,
        tokens: estimateTokens(acc),
      });
    } else {
      const message = err instanceof Error ? err.message : String(err);
      patchTurn({
        content:
          acc ||
          `**Neural link failure.**\n\n\`${message}\`\n\nCheck **Settings → Neural Link** — endpoint, model name, and that the server allows this origin (CORS).`,
        error: true,
        tokens: estimateTokens(acc),
      });
      set((s) => ({ runtime: { ...s.runtime, error: message } }));
      get().pushToast({
        title: "Inference failed",
        description: message.slice(0, 120),
        variant: "error",
      });
    }
    finalize(false);
  } finally {
    abortHolder.abort = null;
  }

  function finalize(ok: boolean) {
    const endedAt = performance.now();
    const runtime = get().runtime;
    const startedAt = runtime.startedAt ?? endedAt;
    const latencyMs = Math.round(endedAt - startedAt);
    const ttftMs = firstTokenAt !== null ? Math.round(firstTokenAt - startedAt) : latencyMs;
    const completionTokens = estimateTokens(acc);
    const tokensPerSecond =
      latencyMs > 0 ? Math.round((completionTokens / (latencyMs / 1000)) * 10) / 10 : 0;

    patchTurn({
      tokens: completionTokens,
      latencyMs,
    });

    set((s) => ({
      runtime: {
        ...s.runtime,
        isStreaming: false,
        streamingTurnId: null,
      },
      telemetry: [
        {
          id: uid("run"),
          ts: Date.now(),
          model: provider.kind === "demo" ? "ultron-demo" : provider.model,
          provider: provider.kind,
          promptTokens,
          completionTokens,
          latencyMs,
          ttftMs,
          tokensPerSecond,
          personaId: persona.id,
          ok,
        },
        ...s.telemetry,
      ].slice(0, 200),
    }));
  }
}
