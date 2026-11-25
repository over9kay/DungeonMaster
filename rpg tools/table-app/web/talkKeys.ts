// Which key lets which player talk. Pure logic.

export interface KeyInfo {
  code: string;
  repeat: boolean;
  ctrl: boolean;
  alt: boolean;
  meta: boolean;
  targetTag: string;
  targetEditable: boolean;
}

// A digit typed here must stay a digit. Buttons are not in the list: digits do nothing on them,
// and the focus rests on "Send to GM" after every round.
const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** "Digit3" or "Numpad3" -> 3. Only 1 to 6 are lanes. */
export function laneOfCode(code: string): number | null {
  const m = /^(?:Digit|Numpad)([1-6])$/.exec(code);
  return m ? Number(m[1]) : null;
}

/** The lane to start recording for, or null when this key press is not a talk key right now. */
export function laneForKeyDown(
  key: KeyInfo,
  ctx: { micOn: boolean; laneIds: number[]; activeLane: number | null },
): number | null {
  if (!ctx.micOn || ctx.activeLane !== null) return null;
  if (key.repeat || key.ctrl || key.alt || key.meta) return null;
  if (key.targetEditable || TYPING_TAGS.has(key.targetTag.toUpperCase())) return null;
  const lane = laneOfCode(key.code);
  return lane !== null && ctx.laneIds.includes(lane) ? lane : null;
}

/** True when releasing this key ends the current recording. */
export function endsRecording(code: string, activeLane: number | null): boolean {
  return activeLane !== null && laneOfCode(code) === activeLane;
}
