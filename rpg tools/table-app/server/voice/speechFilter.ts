// Decides what of the GM's markdown is read aloud. Pure functions, no I/O.

const MAX_SENTENCE = 400;
const MIN_SENTENCE = 12;

export function isFenceMarker(line: string): boolean {
  return /^\s*(```|~~~)/.test(line);
}

/**
 * The game's status words as one pattern: "lifeblood", "LB". A word counts only when it stands alone, not inside
 * another word. Null when the game names none.
 */
export function statusPattern(words: readonly string[]): RegExp | null {
  const escaped = [...new Set(words.map((w) => w.trim()).filter((w) => w.length > 0))]
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"));
  return escaped.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${escaped.join("|")})(?![\\p{L}\\p{N}])`, "iu") : null;
}

/**
 * One complete line of GM markdown -> the text to speak for it, or null when the line is not spoken. `status`: the
 * game's status words (statusPattern); without it, only two number pairs on a line make a status line.
 */
export function speakableLine(line: string, status: RegExp | null = null): string | null {
  let t = line.trim();
  if (!t) return null;
  if (isFenceMarker(t)) return null;
  if (/^([-*_])(\s*\1){2,}$/.test(t)) return null;

  // Leading block marks: headings, quotes, list bullets and numbers (possibly nested, e.g. "> - ").
  for (let before = ""; before !== t; ) {
    before = t;
    t = t.replace(/^(#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)/, "");
  }

  // An HTML comment (the GM's voice hint) is invisible in the window, so it is not read either.
  // One that never closes hides the rest of the line.
  t = t.replace(/<!--[\s\S]*?-->/g, " ").replace(/<!--[\s\S]*$/, "").trim();
  if (!t) return null;

  // Table rows, with or without the leading bar.
  if (t.startsWith("|") || (t.match(/\s\|(\s|$)/g)?.length ?? 0) >= 2) return null;
  // A code span that never closes (a reply stopped mid-roll): say nothing rather than half a roll.
  const ticks = t.match(/`/g)?.length ?? 0;
  if (ticks % 2 === 1) return null;
  if (isMechanics(t, status)) return null;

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
function isMechanics(text: string, status: RegExp | null): boolean {
  const t = text.replace(/[*_`]/g, "");
  // A dice expression with a result: "2d6 = 9", "d6H (2,5) = 5".
  if (/\bd\d+[HL]?\b[^.!?]*=/i.test(t)) return true;
  // A total with an outcome arrow: "= 12 → success".
  if (/=\s*-?\d+\s*→/.test(t)) return true;
  // Status values: "13/15". Two of them, or one next to a status word, make a status line.
  const ratios = t.match(/\b\d+\s*\/\s*\d+\b/g)?.length ?? 0;
  return ratios >= 2 || (ratios === 1 && !!status && status.test(t));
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

export interface VoiceHint {
  name: string;
  gender?: "man" | "woman" | "child";
  age?: "old" | "young";
}

const HINT_WORDS: Record<string, Partial<Omit<VoiceHint, "name">>> = {
  man: { gender: "man" },
  mann: { gender: "man" },
  woman: { gender: "woman" },
  frau: { gender: "woman" },
  child: { gender: "child" },
  kind: { gender: "child" },
  old: { age: "old" },
  alt: { age: "old" },
  young: { age: "young" },
  jung: { age: "young" },
};

/** "<!-- voice: Vorga die Schmiedin, woman, old -->" -> the hint, or null when the line is not one. */
export function parseVoiceHint(raw: string): VoiceHint | null {
  const m = raw.trim().match(/^<!--\s*voice\s*:\s*([\s\S]*?)\s*-->$/i);
  if (!m) return null;
  const [first, ...rest] = m[1].split(",");
  const name = first.replace(/[*_]/g, "").replace(/\s+/g, " ").trim();
  if (!/\p{L}/u.test(name)) return null;
  const hint: VoiceHint = { name };
  // Unknown words are ignored: a hint that says too much still gives the name.
  for (const word of rest.join(" ").toLowerCase().split(/[\s|/]+/)) Object.assign(hint, HINT_WORDS[word]);
  return hint;
}

// Opening quote -> its closing quote. Single quotes are left out: they are also apostrophes.
const QUOTES: Record<string, string> = { "„": "“", "“": "”", '"': '"', "»": "«", "«": "»" };
// Labels that are the narrator speaking, not a character.
const NARRATOR_NAMES = new Set(["gm", "narrator", "erzähler", "erzaehler"]);
// A character's label, "**Tarsk:**" or "**Tarsk**:". Names may have a typographic apostrophe (Ka’thar).
const LABEL = /\*\*([\p{L}][\p{L}'’ -]{0,39})(?::\*\*|\*\*:)/u;
const LABEL_BEFORE_QUOTE = new RegExp(`${LABEL.source}\\s*[*_]{0,2}$`, "u");

const speakerFor = (label: string) => {
  const name = label.trim();
  return NARRATOR_NAMES.has(name.toLowerCase()) ? null : name;
};

/**
 * A character's line, "**Tarsk:** "Turn back!" he snarls.", split into who says what:
 * the quoted words are the character's, the rest is the narrator's (speaker null). The label
 * itself is never in the text. Null when the line is not a character's line, so it is read as
 * narration exactly as before ("**Round 2:**" or "**Note:** ..." without a quote after them).
 */
export function parseDialogueLine(raw: string): { speaker: string | null; text: string }[] | null {
  let t = raw.trim();
  for (let before = ""; before !== t; ) {
    before = t;
    // "* " is a bullet; the space keeps it apart from the label's "**".
    t = t.replace(/^(>\s*|[-+*]\s+|\d+[.)]\s+)/, "");
  }
  // A quote set in italics (**Tarsk:** *"Back!"*) still counts: the stars are dropped later.
  const m = t.match(new RegExp(`^${LABEL.source}\\s*(?=[*_]{0,2}[„"“»«])`, "u"));
  if (!m) return null;
  let speaker = speakerFor(m[1]);

  const parts: { speaker: string | null; text: string }[] = [];
  const add = (who: string | null, text: string) => {
    // „Geh!“, sagt er. -> the narrator says "sagt er.", not ", sagt er."
    if (who === null) text = text.replace(/^[\s,;:.–—]+/, "");
    if (/[\p{L}\p{N}]/u.test(text)) parts.push({ speaker: who, text: text.trim() });
  };
  let rest = t.slice(m[0].length);
  while (rest) {
    const open = rest.search(/[„"“»«]/);
    if (open === -1) {
      add(null, rest);
      break;
    }
    let before = rest.slice(0, open);
    // A second character's label on the same line (**Tarsk:** "Back!" **Vorga:** "No!") gives
    // the words after it to that character, and is not read itself.
    const label = before.match(LABEL_BEFORE_QUOTE);
    if (label) {
      speaker = speakerFor(label[1]);
      before = before.slice(0, label.index);
    }
    add(null, before);
    const close = rest.indexOf(QUOTES[rest[open]], open + 1);
    // A quote that never closes runs to the end of the line.
    add(speaker, close === -1 ? rest.slice(open + 1) : rest.slice(open + 1, close));
    rest = close === -1 ? "" : rest.slice(close + 1);
  }
  return parts;
}
