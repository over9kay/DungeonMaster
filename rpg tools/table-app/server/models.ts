import type { GmModelInfo, GmModelOption } from "../shared/protocol.ts";

const USUAL = "default";
const USUAL_NOTE = "The model this PC normally uses.";
const SAFE_ID = /^[A-Za-z0-9._\-[\]]{1,80}$/;

/** Offered until Claude has said which models this PC's login really has. */
export const FALLBACK_MODELS: GmModelOption[] = [
  { id: USUAL, label: "Usual", note: USUAL_NOTE },
  { id: "claude-fable-5-2", label: "Fable 5.2", note: "Most capable, uses the most of your allowance" },
  { id: "opus", label: "Opus", note: "Best for everyday, complex tasks" },
  { id: "sonnet", label: "Sonnet", note: "Efficient for routine tasks" },
  { id: "haiku", label: "Haiku", note: "Fastest for quick answers" },
];

/** Turns Claude's own list of models into the menu: the usual one first, no model twice. */
export function modelOptions(list: unknown): (GmModelOption & { resolved?: string })[] {
  if (!Array.isArray(list)) return FALLBACK_MODELS;
  const rows = list.filter(
    (m): m is { value: string; resolvedModel?: unknown; displayName?: unknown; description?: unknown } =>
      Boolean(m) && typeof m.value === "string" && SAFE_ID.test(m.value),
  );
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  // Which model "usual" is depends on this PC's Claude settings, so it is named only once the GM has answered.
  const out: (GmModelOption & { resolved?: string })[] = [{ id: USUAL, label: "Usual", note: USUAL_NOTE }];
  const seen = new Set<string>([USUAL]);
  for (const m of rows) {
    const resolved = text(m.resolvedModel) || m.value;
    if (seen.has(m.value) || seen.has(resolved)) continue;
    seen.add(m.value).add(resolved);
    out.push({ id: m.value, label: text(m.displayName) || m.value, note: text(m.description), ...(resolved !== m.value ? { resolved } : {}) });
  }
  return out.length > 1 ? out : FALLBACK_MODELS;
}

/** Remembers which Claude model plays the Game Master. It can be changed while playing. */
export class GmModels {
  private options: (GmModelOption & { resolved?: string })[] = FALLBACK_MODELS;
  private usual = "";
  private chosen: string | null;
  private readonly onChange?: (model: string | null) => void;

  constructor(opts: { chosen: string | null; onChange?: (model: string | null) => void }) {
    this.chosen = opts.chosen;
    this.onChange = opts.onChange;
  }

  /** The list Claude reports for this PC's login. */
  setList(list: unknown): void {
    this.options = modelOptions(list);
  }

  /** The GM answered on the usual model and it was this one. True when that is news. */
  noteUsual(model: string): boolean {
    if (typeof model !== "string" || !SAFE_ID.test(model) || model === this.usual) return false;
    this.usual = model;
    return true;
  }

  /** The model to ask for, or null for the one this PC normally uses. */
  current(): string | null {
    return this.chosen;
  }

  info(): GmModelInfo {
    const chosen = this.chosen ?? USUAL;
    const usualName = this.options.find((o) => o.id === this.usual || o.resolved === this.usual)?.label ?? this.usual;
    const options: GmModelOption[] = this.options.map((o) => ({
      id: o.id,
      label: o.id === USUAL && usualName ? `Usual (${usualName})` : o.label,
      note: o.note,
    }));
    if (!options.some((o) => o.id === chosen)) options.push({ id: chosen, label: chosen, note: "Set in settings.json." });
    return { options, chosen };
  }

  choose(id: unknown): boolean {
    if (typeof id !== "string" || !this.options.some((o) => o.id === id)) return false;
    this.chosen = id === USUAL ? null : id;
    this.onChange?.(this.chosen);
    return true;
  }
}

/**
 * Asks the Claude program on this PC a question about itself. No message is sent, so it uses
 * none of the allowance.
 */
async function askClaude<T>(queryFn: (args: any) => any, ask: (q: any) => Promise<T>): Promise<T> {
  let release!: () => void;
  const hold = new Promise<void>((r) => (release = r));
  async function* nothing(): AsyncGenerator<never> {
    await hold;
  }
  const q = queryFn({ prompt: nothing(), options: { settingSources: [], tools: [], strictMcpConfig: true, settings: { disableAllHooks: true } } });
  try {
    return await ask(q);
  } finally {
    release();
    // Ends the helper program that answered.
    void Promise.resolve(q.return?.(undefined)).catch(() => {});
  }
}

/** Which models this PC's login offers. */
export function fetchModels(queryFn: (args: any) => any): Promise<unknown> {
  return askClaude(queryFn, (q) => q.supportedModels());
}

/** Which sign-in and plan Claude runs on here. */
export function fetchAccount(queryFn: (args: any) => any): Promise<unknown> {
  return askClaude(queryFn, (q) => q.accountInfo());
}
