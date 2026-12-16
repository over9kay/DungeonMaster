/** One sentence the Table had the voice say: its words, its language, and the character's own voice if it has one. */
export interface SaidLine {
  text: string;
  lang: "de" | "en";
  voice?: string;
}

const KEPT = 300;

/**
 * What the Game Master's voice has said lately. A guest's page may ask for the sound of these sentences and of
 * nothing else: the voice runs on the host's PC and on the host's plan, and must not read out whatever a page sends.
 */
export class Said {
  private lines: SaidLine[] = [];

  add(line: SaidLine): void {
    this.lines.push({ text: line.text.trim(), lang: line.lang, ...(line.voice ? { voice: line.voice } : {}) });
    if (this.lines.length > KEPT) this.lines.splice(0, this.lines.length - KEPT);
  }

  clear(): void {
    this.lines = [];
  }

  /**
   * True when this is a sentence the voice said, in the language and voice it was said in, or several such
   * sentences in a row joined by single spaces (a page joins sentences when it has fallen behind).
   */
  allows(text: string, lang: string, voice: string | undefined): boolean {
    const wanted = text.trim();
    if (!wanted) return false;
    for (let start = 0; start < this.lines.length; start++) {
      let rest = wanted;
      for (let i = start; i < this.lines.length; i++) {
        const line = this.lines[i];
        if (line.lang !== lang || line.voice !== voice || !rest.startsWith(line.text)) break;
        rest = rest.slice(line.text.length);
        if (rest === "") return true;
        if (!rest.startsWith(" ")) break;
        rest = rest.slice(1);
      }
    }
    return false;
  }
}

/**
 * The sound of sentences made a moment ago, so that every screen at the table hears one making of it: the host's
 * window and each guest's page ask for the same sentences, and the online voice is paid for by the letter.
 */
export class SpokenCache {
  private made = new Map<string, Promise<Uint8Array>>();
  private readonly max: number;

  constructor(max = 60) {
    this.max = max;
  }

  get(text: string, lang: string, voice: string | undefined, make: () => Promise<Uint8Array>): Promise<Uint8Array> {
    const key = JSON.stringify([lang, voice ?? null, text]);
    const had = this.made.get(key);
    if (had) return had;
    const sound = make();
    this.made.set(key, sound);
    // A making that failed is not kept: the next asking tries again.
    sound.catch(() => this.made.get(key) === sound && this.made.delete(key));
    while (this.made.size > this.max) this.made.delete(this.made.keys().next().value as string);
    return sound;
  }

  /** The voices changed (another narrator, another character's voice): what was made before no longer fits. */
  clear(): void {
    this.made.clear();
  }
}
