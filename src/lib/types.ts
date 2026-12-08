import type { ProviderKind } from "./ai/providers";

export type ViewId = "console" | "telemetry" | "memory" | "personas" | "settings";

export interface Persona {
  id: string;
  name: string;
  codename: string;
  tagline: string;
  systemPrompt: string;
  accent: "plasma" | "violet" | "magenta" | "lime" | "ember";
  builtIn?: boolean;
}

export interface ChatTurn {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  ts: number;
  model?: string;
  latencyMs?: number;
  tokens?: number;
  error?: boolean;
  aborted?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  personaId: string;
  messages: ChatTurn[];
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
}

export interface ProviderConfig {
  kind: ProviderKind;
  baseUrl: string;
  model: string;
  apiKey: string;
  systemPrompt: string;
}

export interface AppearanceConfig {
  accent: "plasma" | "violet" | "magenta" | "lime";
  density: "comfortable" | "compact";
  ambience: boolean;
  scanlines: boolean;
  typewriter: boolean;
  sound: boolean;
}

export interface BehaviorConfig {
  streamResponse: boolean;
  autoTitle: boolean;
  keepHistory: boolean;
  maxContextMessages: number;
  temperature: number;
}

export interface TelemetryRun {
  id: string;
  ts: number;
  model: string;
  provider: ProviderKind;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  ttftMs: number;
  tokensPerSecond: number;
  personaId: string;
  ok: boolean;
}
