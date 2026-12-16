import type { GmModelInfo, GmModelOption } from "../../shared/protocol.ts";
import type { AgyModel } from "./agy.ts";
import { CHATGPT, GOOGLE, chatgptId, chatgptModel, googleId, googleModel, providerOf } from "./gmProvider.ts";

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

/** At most this many of another AI's models are offered (Antigravity lists one per thinking level). */
const MAX_OTHER = 16;

/** What is known of another AI on this PC: whether its program is there and signed in, and the models it offers. */
export interface OtherAiState {
  installed: boolean;
  ready: boolean;
  models: { id: string; name: string }[];
}
export type GoogleState = OtherAiState;

type Other = "google" | "chatgpt";
/** The other AIs, in the menu's order, and how the menu speaks of them. */
const OTHERS: Record<Other, { usual: string; group: string; note: string; usualNote: string; notInstalled: string; notReady: string; unavailable: string; idOf: (m: string) => string; modelOf: (id: string) => string | null }> = {
  google: {
    usual: GOOGLE,
    group: "Google",
    note: "On your Google AI plan, through Google's Antigravity CLI. Nothing is billed per reply.",
    usualNote: "Antigravity's usual model.",
    notInstalled: "Install Google's Antigravity CLI to let Google play the Game Master.",
    notReady: "Sign in to Google's Antigravity CLI to let Google play the Game Master.",
    unavailable: "Google's Antigravity CLI is not installed or not signed in on this PC.",
    idOf: googleId,
    modelOf: googleModel,
  },
  chatgpt: {
    usual: CHATGPT,
    group: "ChatGPT",
    note: "On your ChatGPT plan, through OpenAI's Codex. Nothing is billed per reply.",
    usualNote: "Codex's usual model.",
    notInstalled: "Install OpenAI's Codex to let ChatGPT play the Game Master.",
    notReady: "Sign in to Codex with your ChatGPT account to let ChatGPT play the Game Master.",
    unavailable: "OpenAI's Codex is not installed or not signed in on this PC.",
    idOf: chatgptId,
    modelOf: chatgptModel,
  },
};
const otherOf = (id: string | null): Other | null => {
  const p = providerOf(id);
  return p === "claude" ? null : p;
};

/** Remembers which model plays the Game Master, of Claude's, Google's or ChatGPT's. It can be changed while playing. */
export class GmModels {
  private options: (GmModelOption & { resolved?: string })[] = FALLBACK_MODELS;
  private usual = "";
  /** Null until the AI has been looked for: then nothing of it is shown. */
  private others: Record<Other, OtherAiState | null> = { google: null, chatgpt: null };
  private othersUsual: Record<Other, string> = { google: "", chatgpt: "" };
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

  /** What was found of another AI on this PC. True when the menu changed. */
  setOther(ai: Other, state: OtherAiState): boolean {
    const before = this.others[ai];
    const models = state.ready && state.models.length ? state.models : state.ready ? (before?.models ?? []) : [];
    const next: OtherAiState = {
      installed: state.installed,
      ready: state.ready,
      models: models
        .filter((m) => SAFE_ID.test(m.id))
        .slice(0, MAX_OTHER)
        .map((m) => ({ id: m.id, name: m.name })),
    };
    if (JSON.stringify(next) === JSON.stringify(before)) return false;
    this.others[ai] = next;
    return true;
  }

  /** The AI named the models of its sign-in when a conversation was opened. True when the menu changed. */
  setOtherModels(ai: Other, models: { id: string; name: string }[]): boolean {
    if (!models.length) return false;
    return this.setOther(ai, { installed: true, ready: true, models });
  }

  /** What was found of Google on this PC. True when the menu changed. */
  setGoogle(state: GoogleState): boolean {
    return this.setOther("google", state);
  }

  /** Google named the models of its sign-in when a conversation was opened. True when the menu changed. */
  setGoogleModels(models: AgyModel[]): boolean {
    return this.setOtherModels("google", models);
  }

  /** What was found of ChatGPT (OpenAI's Codex) on this PC. True when the menu changed. */
  setChatgpt(state: OtherAiState): boolean {
    return this.setOther("chatgpt", state);
  }

  /**
   * The GM answered on the usual model of its AI and it was this one. True when that is news for the menu (only while
   * the usual one is chosen: a chosen model is already named).
   */
  noteUsual(model: string): boolean {
    if (typeof model !== "string") return false;
    const ai = otherOf(model);
    if (ai) {
      // Only while its usual one is chosen does the model that answers say which that is.
      const id = OTHERS[ai].modelOf(model);
      if (this.chosen !== OTHERS[ai].usual || !id || !SAFE_ID.test(id) || id === this.othersUsual[ai]) return false;
      this.othersUsual[ai] = id;
      return true;
    }
    if (this.chosen !== null || !SAFE_ID.test(model) || model === this.usual) return false;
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
    for (const ai of Object.keys(OTHERS) as Other[]) options.push(...this.otherOptions(ai));
    if (!options.some((o) => o.id === chosen)) {
      const ai = otherOf(chosen);
      options.push(
        ai
          ? { id: chosen, label: `${OTHERS[ai].modelOf(chosen) ?? "Usual"} (not available now)`, note: OTHERS[ai].unavailable, group: OTHERS[ai].group }
          : { id: chosen, label: chosen, note: "Set in settings.json." },
      );
    }
    return { options, chosen };
  }

  /** Another AI's part of the menu: its models when its program is ready, else one line that says what is missing. */
  private otherOptions(ai: Other): GmModelOption[] {
    const g = this.others[ai];
    const o = OTHERS[ai];
    if (!g) return [];
    if (!g.installed) return [{ id: `${o.usual}:-`, label: "Not installed (see Accounts & keys)", note: o.notInstalled, group: o.group, disabled: true }];
    if (!g.ready) return [{ id: `${o.usual}:-`, label: "Not signed in (see Accounts & keys)", note: o.notReady, group: o.group, disabled: true }];
    const usualId = this.othersUsual[ai];
    const usualName = usualId ? (g.models.find((m) => m.id === usualId)?.name ?? usualId) : "";
    return [
      { id: o.usual, label: usualName ? `Usual (${usualName})` : "Usual", note: `${o.usualNote} ${o.note}`, group: o.group },
      ...g.models.map((m) => ({ id: o.idOf(m.id), label: m.name, note: o.note, group: o.group })),
    ];
  }

  choose(id: unknown): boolean {
    if (typeof id !== "string") return false;
    const ai = otherOf(id);
    if (ai ? !this.otherOptions(ai).some((o) => o.id === id && !o.disabled) : !this.options.some((o) => o.id === id)) return false;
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
