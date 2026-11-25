// Which key lets which player talk. Pure logic.

export interface KeyInfo {
  code: string;
  repeat: boolean;
  ctrl: boolean;
  alt: boolean;
  meta: boolean;
  targetTag: string;
  /** The `type` of an input element, "" for anything else. */
  targetType: string;
  targetEditable: boolean;
}

// A digit typed into these must stay a digit. Buttons, sliders and checkboxes are not typing:
// digits do nothing there, and the focus rests on them after every click.
const NOT_TYPED_INTO = new Set(["range", "checkbox", "radio", "button", "submit", "reset", "color", "file", "image"]);

function isTyping(key: KeyInfo): boolean {
  if (key.targetEditable) return true;
  const tag = key.targetTag.toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  return tag === "INPUT" && !NOT_TYPED_INTO.has(key.targetType.toLowerCase());
}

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
  if (isTyping(key)) return null;
  const lane = laneOfCode(key.code);
  return lane !== null && ctx.laneIds.includes(lane) ? lane : null;
}

/** True when releasing this key ends the current recording. */
export function endsRecording(code: string, activeLane: number | null): boolean {
  return activeLane !== null && laneOfCode(code) === activeLane;
}
