import { detectLanguage, type Lang } from "./language.ts";
import { isFenceMarker, speakableLine, splitSentences } from "./speechFilter.ts";

export interface Utterance {
  text: string;
  lang: Lang;
}

/**
 * Turns the GM's text, as it streams in, into sentences to read aloud.
 *
 * Whether a line is spoken at all (a dice line is not) is only certain once the line is
 * complete, so the stream works line by line. Plain narration is released sentence by
 * sentence before its line ends, so the voice can start early; anything that might still
 * turn out to be mechanics waits for the end of its line.
 */
export class SpeechStream {
  lang: Lang;
  /** The current, not yet finished line. */
  private buffer = "";
  private inFence = false;
  /** How many characters of the current line's speakable text were already released. */
  private consumed = 0;

  constructor(startLang: Lang = "en") {
    this.lang = startLang;
  }

  push(delta: string): Utterance[] {
    const out: string[] = [];
    this.buffer += delta.replace(/\r/g, "");
    for (let nl = this.buffer.indexOf("\n"); nl !== -1; nl = this.buffer.indexOf("\n")) {
      const line = this.buffer.slice(0, nl);
      this.buffer = this.buffer.slice(nl + 1);
      out.push(...this.finishLine(line));
    }
    out.push(...this.releaseEarly());
    return this.tag(out);
  }

  end(): Utterance[] {
    const line = this.buffer;
    this.buffer = "";
    const out = line ? this.finishLine(line) : [];
    this.consumed = 0;
    return this.tag(out);
  }

  private finishLine(line: string): string[] {
    const consumed = this.consumed;
    this.consumed = 0;
    if (isFenceMarker(line)) {
      // A block opened and closed on one line ("```Bear 13/15```") is skipped without changing state.
      const rest = line.trim().slice(3);
      const closedOnSameLine = /\S/.test(rest) && /(```|~~~)\s*$/.test(rest);
      if (!closedOnSameLine) this.inFence = !this.inFence;
      return [];
    }
    if (this.inFence) return [];
    const speakable = speakableLine(line);
    if (speakable === null) return [];
    return splitSentences(speakable.slice(consumed));
  }

  /** Releases the finished sentences of a line that is still being written, when that is safe. */
  private releaseEarly(): string[] {
    if (this.inFence || !this.buffer) return [];
    // Code, links, tables, lists, headings and quotes can change what the line means: wait for its end.
    if (/[`\[\]]/.test(this.buffer) || /^\s*([|\-*_#>+~]|\d+[.)])/.test(this.buffer)) return [];
    const speakable = speakableLine(this.buffer);
    if (speakable === null) return [];
    const sentences = splitSentences(speakable.slice(this.consumed));
    // The last sentence may still be growing: keep it back.
    const ready = sentences.slice(0, -1);
    let pos = this.consumed;
    for (const sentence of ready) {
      const at = speakable.indexOf(sentence, pos);
      if (at === -1) return [];
      pos = at + sentence.length;
    }
    this.consumed = pos;
    return ready;
  }

  private tag(sentences: string[]): Utterance[] {
    return sentences.map((text) => {
      this.lang = detectLanguage(text, this.lang);
      return { text, lang: this.lang };
    });
  }
}
