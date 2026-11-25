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
  if (/^([-*_])(\s*\1){2,}$/.test(t)) return null;

  // Leading block marks: headings, quotes, list bullets and numbers (possibly nested, e.g. "> - ").
  for (let before = ""; before !== t; ) {
    before = t;
    t = t.replace(/^(#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)/, "");
  }

  // Table rows, with or without the leading bar.
  if (t.startsWith("|") || (t.match(/\s\|(\s|$)/g)?.length ?? 0) >= 2) return null;
  // A code span that never closes (a reply stopped mid-roll): say nothing rather than half a roll.
  const ticks = t.match(/`/g)?.length ?? 0;
  if (ticks % 2 === 1) return null;
  if (isMechanics(t)) return null;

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

  // What is left of a roll line after its code is removed ("→ hit, 5 damage.") is not narration.
  if (ticks > 0 && t.split(" ").filter((w) => /\p{L}/u.test(w)).length < 4) return null;
  return /[\p{L}\p{N}]/u.test(t) ? t : null;
}

/** Roll and status lines the GM wrote as plain text instead of code. */
function isMechanics(text: string): boolean {
  const t = text.replace(/[*_`]/g, "");
  // A dice expression with a result: "2d6 = 9", "d6H (2,5) = 5".
  if (/\bd\d+[HL]?\b[^.!?]*=/i.test(t)) return true;
  // A total with an outcome arrow: "= 12 → success".
  if (/=\s*-?\d+\s*→/.test(t)) return true;
  // Status values: "13/15". Two of them, or one next to a status word, make a status line.
  const ratios = t.match(/\b\d+\s*\/\s*\d+\b/g)?.length ?? 0;
  return ratios >= 2 || (ratios === 1 && /\b(lifeblood|hero points?|LB|HP)\b/i.test(t));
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
    const before = clean.slice(start, m.index);
    if (/^\.\s+$/.test(m[0])) {
      // An initial or one-letter abbreviation ("J.", "z. B."), a common abbreviation ("Nr.", "Dr."),
      // or a German ordinal ("am 3. Tag") is not the end of a sentence.
      if (/(^|[\s(])\p{L}$/u.test(before)) continue;
      if (/(^|[\s(])(Nr|Dr|Mr|Mrs|Ms|St|Prof|bzw|ca|vgl|No|vs)$/i.test(before)) continue;
      if (/(^|[\s(])\d{1,2}$/.test(before) && /\p{Lu}/u.test(next)) continue;
    }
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
