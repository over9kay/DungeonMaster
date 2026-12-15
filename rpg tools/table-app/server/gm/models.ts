import type { GmModelInfo, GmModelOption } from "../../shared/protocol.ts";
import type { AgyModel } from "./agy.ts";
import { GOOGLE, googleId, googleModel, providerOf } from "./gmProvider.ts";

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

/** At most this many of Google's models are offered (Antigravity lists one per thinking level). */
const MAX_GOOGLE = 16;
const GROUP_GOOGLE = "Google";
const GOOGLE_NOTE = "On your Google AI plan, through Google's Antigravity CLI. Nothing is billed per reply.";

/** What is known of Google on this PC: whether its CLI is there and signed in, and the models it offers. */
export interface GoogleState {
  installed: boolean;
  ready: boolean;
  models: AgyModel[];
}

/** Remembers which model plays the Game Master, of Claude's or Google's. It can be changed while playing. */
export class GmModels {
  private options: (GmModelOption & { resolved?: string })[] = FALLBACK_MODELS;
  private usual = "";
  /** Null until Google has been looked for: then nothing of Google is shown. */
  private google: GoogleState | null = null;
  private googleUsual = "";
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

  /** What was found of Google on this PC. True when the menu changed. */
  setGoogle(state: GoogleState): boolean {
    const models = state.ready && state.models.length ? state.models : state.ready ? (this.google?.models ?? []) : [];
    const next: GoogleState = { installed: state.installed, ready: state.ready, models: models.filter((m) => SAFE_ID.test(m.id)).slice(0, MAX_GOOGLE) };
    if (JSON.stringify(next) === JSON.stringify(this.google)) return false;
    this.google = next;
    return true;
  }

  /** Google named the models of its sign-in when a conversation was opened. True when the menu changed. */
  setGoogleModels(models: AgyModel[]): boolean {
    if (!models.length) return false;
    return this.setGoogle({ installed: true, ready: true, models });
  }

  /**
   * The GM answered on the usual model of its AI and it was this one. True when that is news for the menu (only while
   * the usual one is chosen: a chosen model is already named).
   */
  noteUsual(model: string): boolean {
    if (typeof model !== "string") return false;
    if (providerOf(model) === "google") {
      const id = googleModel(model);
      if (!id || !SAFE_ID.test(id) || id === this.googleUsual) return false;
      this.googleUsual = id;
      return this.chosen === GOOGLE;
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
    options.push(...this.googleOptions());
    if (!options.some((o) => o.id === chosen)) {
      options.push(
        providerOf(chosen) === "google"
          ? { id: chosen, label: `${googleModel(chosen) ?? "Usual"} (not available now)`, note: "Google's Antigravity CLI is not installed or not signed in on this PC.", group: GROUP_GOOGLE }
          : { id: chosen, label: chosen, note: "Set in settings.json." },
      );
    }
    return { options, chosen };
  }

  /** Google's part of the menu: its models when its CLI is ready, else one line that says what is missing. */
  private googleOptions(): GmModelOption[] {
    const g = this.google;
    if (!g) return [];
    if (!g.installed) return [{ id: `${GOOGLE}:-`, label: "Not installed (see Accounts & keys)", note: "Install Google's Antigravity CLI to let Google play the Game Master.", group: GROUP_GOOGLE, disabled: true }];
    if (!g.ready) return [{ id: `${GOOGLE}:-`, label: "Not signed in (see Accounts & keys)", note: "Sign in to Google's Antigravity CLI to let Google play the Game Master.", group: GROUP_GOOGLE, disabled: true }];
    const usualName = this.googleUsual ? (g.models.find((m) => m.id === this.googleUsual)?.name ?? this.googleUsual) : "";
    return [
      { id: GOOGLE, label: usualName ? `Usual (${usualName})` : "Usual", note: `Antigravity's usual model. ${GOOGLE_NOTE}`, group: GROUP_GOOGLE },
      ...g.models.map((m) => ({ id: googleId(m.id), label: m.name, note: GOOGLE_NOTE, group: GROUP_GOOGLE })),
    ];
  }

  choose(id: unknown): boolean {
    if (typeof id !== "string") return false;
    const google = providerOf(id) === "google";
    if (google ? !this.googleOptions().some((o) => o.id === id && !o.disabled) : !this.options.some((o) => o.id === id)) return false;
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
