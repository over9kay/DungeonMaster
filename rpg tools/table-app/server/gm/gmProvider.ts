/**
 * Which AI plays the Game Master. Claude is the Table's own (the Claude Agent SDK on this PC's Claude sign-in); Google
 * runs through Google's official Antigravity CLI (`agy`) on this PC's Google sign-in. Both play on the owner's plan:
 * neither is ever run on a key that is billed per use.
 *
 * The model chosen in the window names its AI: a Claude model by its own name ("opus", "default"), a Google one as
 * "google" (Antigravity's usual model) or "google:<model>" (one of the models `agy models` lists).
 */
export type GmProvider = "claude" | "google";

export const GOOGLE = "google";
const GOOGLE_PREFIX = "google:";

/** The AI a chosen model belongs to. null (the PC's usual Claude model) is Claude's. */
export function providerOf(model: string | null | undefined): GmProvider {
  return model === GOOGLE || (typeof model === "string" && model.startsWith(GOOGLE_PREFIX)) ? "google" : "claude";
}

/** The model to ask Antigravity for, or null for its usual one. */
export function googleModel(model: string | null | undefined): string | null {
  if (typeof model !== "string" || !model.startsWith(GOOGLE_PREFIX)) return null;
  const id = model.slice(GOOGLE_PREFIX.length);
  return id.length > 0 ? id : null;
}

/** How the window's id for a Google model is made from Antigravity's own. */
export const googleId = (model: string): string => `${GOOGLE_PREFIX}${model}`;

/** The AI's name in sentences the players read. */
export const PROVIDER_NAME: Record<GmProvider, string> = { claude: "Claude", google: "Google's Gemini" };
