/**
 * Which AI plays the Game Master. Claude is the Table's own (the Claude Agent SDK on this PC's Claude sign-in); Google
 * runs through Google's official Antigravity CLI (`agy`) on this PC's Google sign-in; ChatGPT runs through OpenAI's
 * official Codex program on this PC's ChatGPT sign-in. Each plays on the owner's plan: none is ever run on a key that
 * is billed per use.
 *
 * The model chosen in the window names its AI: a Claude model by its own name ("opus", "default"); a Google one as
 * "google" (Antigravity's usual model) or "google:<model>" (one of the models `agy models` lists); a ChatGPT one as
 * "chatgpt" (Codex's usual model) or "chatgpt:<model>" (one of the models Codex lists for the sign-in).
 */
export type GmProvider = "claude" | "google" | "chatgpt";

export const GOOGLE = "google";
const GOOGLE_PREFIX = "google:";
export const CHATGPT = "chatgpt";
const CHATGPT_PREFIX = "chatgpt:";

/** The AI a chosen model belongs to. null (the PC's usual Claude model) is Claude's. */
export function providerOf(model: string | null | undefined): GmProvider {
  if (typeof model !== "string") return "claude";
  if (model === GOOGLE || model.startsWith(GOOGLE_PREFIX)) return "google";
  if (model === CHATGPT || model.startsWith(CHATGPT_PREFIX)) return "chatgpt";
  return "claude";
}

/** The model to ask Antigravity for, or null for its usual one. */
export function googleModel(model: string | null | undefined): string | null {
  if (typeof model !== "string" || !model.startsWith(GOOGLE_PREFIX)) return null;
  const id = model.slice(GOOGLE_PREFIX.length);
  return id.length > 0 ? id : null;
}

/** How the window's id for a Google model is made from Antigravity's own. */
export const googleId = (model: string): string => `${GOOGLE_PREFIX}${model}`;

/** The model to ask Codex for, or null for its usual one. */
export function chatgptModel(model: string | null | undefined): string | null {
  if (typeof model !== "string" || !model.startsWith(CHATGPT_PREFIX)) return null;
  const id = model.slice(CHATGPT_PREFIX.length);
  return id.length > 0 ? id : null;
}

/** How the window's id for a ChatGPT model is made from Codex's own. */
export const chatgptId = (model: string): string => `${CHATGPT_PREFIX}${model}`;

/** The AI's name in sentences the players read. */
export const PROVIDER_NAME: Record<GmProvider, string> = { claude: "Claude", google: "Google's Gemini", chatgpt: "ChatGPT" };
