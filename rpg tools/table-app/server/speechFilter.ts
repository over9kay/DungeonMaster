// Decides what of the GM's markdown is read aloud. Pure functions, no I/O.

const MAX_SENTENCE = 400;
const MIN_SENTENCE = 12;

export function isFenceMarker(line: string): boolean {
  return /^\s*(```|~~~)/.test(line);
}

/** One complete line of GM markdown -> the text to speak for it, or null when the line is not spoken. */
export function speakableLine(line: string): string | null {
  let t = line.trim();
  if (!t) return null;
  if (isFenceMarker(t)) return null;
  if (t.startsWith("|")) return null;
  if (/^([-*_])(\s*\1){2,}$/.test(t)) return null;

  // Leading block marks: headings, quotes, list bullets and numbers (possibly nested, e.g. "> - ").
  for (let before = ""; before !== t; ) {
    before = t;
    t = t.replace(/^(#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)/, "");
  }

  t = t
    .replace(/`[^`]*`/g, " ") // code spans: dice and status values are shown, not read
    .replace(/`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links: keep the words
    .replace(/[*~]/g, "") // emphasis marks
    .replace(/(^|[\s(„"“'])_+/g, "$1") // underscores used as emphasis, not those inside words
    .replace(/_+(?=$|[\s).,;:!?"”“'])/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?…])/g, "$1")
    .trim();

  return /[\p{L}\p{N}]/u.test(t) ? t : null;
}

/** Cuts a piece that is too long for one breath at a comma or semicolon, else at a space. */
function cutLong(piece: string): string[] {
  const out: string[] = [];
  let rest = piece;
  while (rest.length > MAX_SENTENCE) {
    const window = rest.slice(0, MAX_SENTENCE);
    const comma = Math.max(window.lastIndexOf(","), window.lastIndexOf(";"));
    let cut = comma > 0 ? comma + 1 : window.lastIndexOf(" ");
    if (cut <= 0) cut = MAX_SENTENCE;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** Splits speakable text into sentences of sensible size for the voice. */
export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];

  const pieces: string[] = [];
  let start = 0;
  const boundary = /[.!?…]+["”“'»)]*\s+/g;
  for (let m = boundary.exec(clean); m; m = boundary.exec(clean)) {
    const end = m.index + m[0].length;
    const next = clean[end] ?? "";
    // "he screams" after a quoted exclamation continues the sentence.
    if (/\p{Ll}/u.test(next)) continue;
    // An initial such as "J." is not the end of a sentence.
    const before = clean.slice(start, m.index);
    if (m[0].startsWith(".") && /(^|\s)\p{Lu}$/u.test(before)) continue;
    pieces.push(clean.slice(start, end).trim());
    start = end;
  }
  if (start < clean.length) pieces.push(clean.slice(start).trim());

  // Very short pieces ("No.") sound chopped on their own: join them to a neighbour.
  const merged: string[] = [];
  let carry = "";
  for (const piece of pieces) {
    const joined = carry ? `${carry} ${piece}` : piece;
    if (joined.length < MIN_SENTENCE) carry = joined;
    else {
      merged.push(joined);
      carry = "";
    }
  }
  if (carry) {
    if (merged.length) merged[merged.length - 1] += ` ${carry}`;
    else merged.push(carry);
  }

  return merged.flatMap(cutLong);
}
