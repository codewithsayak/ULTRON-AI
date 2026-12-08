import { Fragment, useMemo, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "./utils";
import { cn } from "./cn";

/* ------------------------------------------------------------------ */
/*  A small, dependency-free markdown renderer tuned for chat output. */
/*  Handles: fenced code, headings, lists, quotes, tables, rules.     */
/* ------------------------------------------------------------------ */

type Block =
  | { kind: "code"; lang: string; body: string }
  | { kind: "heading"; level: number; body: string }
  | { kind: "quote"; body: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "hr" }
  | { kind: "p"; body: string };

const FENCE = /^```(\w*)\s*$/;

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code
    const fence = line.match(FENCE);
    if (fence) {
      const lang = fence[1] || "";
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      i++; // closing fence
      blocks.push({ kind: "code", lang, body: body.join("\n") });
      continue;
    }

    // Blank
    if (!line.trim()) {
      i++;
      continue;
    }

    // Heading
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      blocks.push({ kind: "heading", level: heading[1].length, body: heading[2] });
      i++;
      continue;
    }

    // HR
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push({ kind: "hr" });
      i++;
      continue;
    }

    // Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:|-]+\|[\s:|-]*\s*$/.test(lines[i + 1])
    ) {
      const head = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ kind: "table", head, rows });
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        body.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ kind: "quote", body: body.join("\n") });
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ""));
        i++;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push({ kind: "ol", items });
      continue;
    }

    // Paragraph
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !FENCE.test(lines[i]) &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i])
    ) {
      para.push(lines[i]);
      i++;
    }
    if (para.length) blocks.push({ kind: "p", body: para.join("\n") });
  }

  return blocks;
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

/* ------------------------------- Inline ------------------------------ */

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\([^)]+\))/g;

export function Inline({ text }: { text: string }) {
  const nodes = useMemo<ReactNode[]>(() => {
    const parts = text.split(INLINE);
    return parts.map((part, idx) => {
      if (!part) return null;
      if (/^\*\*[^*]+\*\*$/.test(part) || /^__[^_]+__$/.test(part)) {
        return (
          <strong key={idx} className="font-semibold text-slate-100">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (/^`[^`]+`$/.test(part)) {
        return (
          <code
            key={idx}
            className="rounded-md border border-plasma/20 bg-plasma/[0.07] px-1.5 py-0.5 font-mono text-[0.86em] text-plasma-soft"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (/^\*[^*\n]+\*$/.test(part) || /^_[^_\n]+_$/.test(part)) {
        return (
          <em key={idx} className="text-slate-300 italic">
            {part.slice(1, -1)}
          </em>
        );
      }
      const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) {
        return (
          <a
            key={idx}
            href={link[2]}
            target="_blank"
            rel="noreferrer noopener"
            className="text-plasma underline decoration-plasma/40 underline-offset-2 hover:decoration-plasma"
          >
            {link[1]}
          </a>
        );
      }
      return <Fragment key={idx}>{part}</Fragment>;
    });
  }, [text]);

  return <>{nodes}</>;
}

/* ------------------------------- Render ------------------------------ */

export function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);

  return (
    <div className={cn("space-y-3.5 text-[14.5px] leading-[1.72] text-slate-300", className)}>
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
    </div>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "code":
      return <CodeBlock lang={block.lang} body={block.body} />;

    case "heading": {
      const styles: Record<number, string> = {
        1: "text-[1.32em] font-semibold text-slate-100 tracking-tight",
        2: "text-[1.18em] font-semibold text-slate-100 tracking-tight",
        3: "text-[1.05em] font-semibold text-slate-100",
        4: "text-[1em] font-semibold text-slate-200",
        5: "text-[0.92em] font-semibold uppercase tracking-wider text-slate-300",
        6: "text-[0.86em] font-semibold uppercase tracking-wider text-slate-400",
      };
      const Tag = `h${Math.min(block.level, 6)}` as "h1";
      return (
        <Tag className={cn("mt-5 first:mt-0 flex items-baseline gap-2", styles[block.level])}>
          {block.level <= 2 && (
            <span className="inline-block h-3 w-[2px] shrink-0 translate-y-[1px] rounded-full bg-gradient-to-b from-plasma to-violet-core" />
          )}
          <Inline text={block.body} />
        </Tag>
      );
    }

    case "quote":
      return (
        <blockquote className="relative rounded-r-xl border-l-2 border-plasma/40 bg-plasma/[0.035] py-2.5 pl-4 pr-3 text-slate-400 italic">
          <Inline text={block.body} />
        </blockquote>
      );

    case "ul":
      return (
        <ul className="space-y-1.5">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-plasma/70" />
              <span className="min-w-0">
                <Inline text={item} />
              </span>
            </li>
          ))}
        </ul>
      );

    case "ol":
      return (
        <ol className="space-y-1.5">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="mt-[2px] w-5 shrink-0 font-mono text-[11px] text-plasma/70">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0">
                <Inline text={item} />
              </span>
            </li>
          ))}
        </ol>
      );

    case "table":
      return (
        <div className="overflow-x-auto rounded-xl border border-slate-400/10">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-white/[0.03]">
                {block.head.map((h, i) => (
                  <th
                    key={i}
                    className="border-b border-slate-400/10 px-3 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400"
                  >
                    <Inline text={h} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="hover:bg-white/[0.015]">
                  {row.map((cell, c) => (
                    <td key={c} className="border-b border-slate-400/[0.06] px-3 py-2 align-top text-slate-300">
                      <Inline text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "hr":
      return <div className="divider-glow my-5" />;

    case "p":
      return (
        <p className="whitespace-pre-wrap">
          <Inline text={block.body} />
        </p>
      );
  }
}

function CodeBlock({ lang, body }: { lang: string; body: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    const ok = await copyText(body);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="group/code overflow-hidden rounded-xl border border-slate-400/10 bg-[#05080e]">
      <div className="flex items-center justify-between border-b border-slate-400/[0.08] bg-white/[0.02] px-3 py-1.5">
        <span className="micro">{lang || "code"}</span>
        <button
          onClick={onCopy}
          className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500 transition hover:bg-white/5 hover:text-plasma-soft"
        >
          {copied ? <Check size={11} className="text-lime-core" /> : <Copy size={11} />}
          {copied ? "copied" : "copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-[#c8d6e5]">
        <code>{body}</code>
      </pre>
    </div>
  );
}
