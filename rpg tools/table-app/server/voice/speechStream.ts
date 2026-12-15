import { detectLanguage, type Lang } from "../language.ts";
import {
  isFenceMarker,
  parseDialogueLine,
  parseVoiceHint,
  speakableLine,
  splitSentences,
  type VoiceHint,
} from "./speechFilter.ts";

export interface Utterance {
  text: string;
  lang: Lang;
  /** The character's name as the GM wrote it in the label; absent for narration. */
  speaker?: string;
}

interface Piece {
  text: string;
  speaker?: string;
}

/**
 * Turns the GM's text, as it streams in, into sentences to read aloud.
 *
 * Whether a line is spoken at all (a dice line is not) is only certain once the line is
 * complete, so the stream works line by line. Plain narration is released sentence by
 * sentence before its line ends, so the voice can start early; anything that might still
 * turn out to be mechanics, a character's line or a voice hint waits for the end of its line.
 */
export class SpeechStream {
  lang: Lang;
  /** The current, not yet finished line. */
  private buffer = "";
  private inFence = false;
  /** The lines of an HTML comment that spans several lines, while it is still open. */
  private comment: string[] | null = null;
  /** How many characters of the current line's speakable text were already released. */
  private consumed = 0;
  private hints: VoiceHint[] = [];

  /** `status`: the game's status words (speechFilter.ts, statusPattern), so a status line is not read aloud. */
  constructor(
    startLang: Lang = "en",
    private readonly status: RegExp | null = null,
  ) {
    this.lang = startLang;
  }

  push(delta: string): Utterance[] {
    const out: Piece[] = [];
    this.buffer += delta.replace(/\r/g, "");
    for (let nl = this.buffer.indexOf("\n"); nl !== -1; nl = this.buffer.indexOf("\n")) {
      const line = this.buffer.slice(0, nl);
      this.buffer = this.buffer.slice(nl + 1);
      out.push(...this.finishLine(line));
    }
    out.push(...this.releaseEarly().map((text) => ({ text })));
    return this.tag(out);
  }

  end(): Utterance[] {
    const line = this.buffer;
    this.buffer = "";
    const out = line ? this.finishLine(line) : [];
    this.consumed = 0;
    this.comment = null;
    return this.tag(out);
  }

  /** The voice hints the GM wrote so far, each given out once. */
  takeHints(): VoiceHint[] {
    const hints = this.hints;
    this.hints = [];
    return hints;
  }

  private finishLine(line: string): Piece[] {
    const consumed = this.consumed;
    this.consumed = 0;
    if (this.comment) {
      // Inside a comment nothing is spoken; a hint written over several lines still counts.
      // Inside a quote each of its lines starts with ">", which is not part of the hint.
      const close = line.indexOf("-->");
      this.comment.push((close === -1 ? line : line.slice(0, close + 3)).replace(/^\s*(>\s*)+/, ""));
      if (close === -1) return [];
      this.hint(this.comment.join(" "));
      this.comment = null;
      // What follows the comment on its closing line ("-->**Tarsk:** "Back!"") is read as usual.
      line = line.slice(close + 3);
      if (!line.trim()) return [];
    }
    if (isFenceMarker(line)) {
      // A block opened and closed on one line ("```Bear 13/15```") is skipped without changing state.
      const rest = line.trim().slice(3);
      const closedOnSameLine = /\S/.test(rest) && /(```|~~~)\s*$/.test(rest);
      if (!closedOnSameLine) this.inFence = !this.inFence;
      return [];
    }
    if (this.inFence) return [];
    const opened = line.lastIndexOf("<!--");
    if (opened !== -1 && !line.includes("-->", opened)) {
      this.comment = [line.slice(opened)];
      line = line.slice(0, opened);
    }
    // A hint may share its line with the label it belongs to.
    for (const c of line.match(/<!--[\s\S]*?-->/g) ?? []) this.hint(c);
    const speakable = speakableLine(line, this.status);
    if (speakable === null) return [];
    // A character's line is never released early, so nothing of it was consumed.
    const dialogue = consumed === 0 ? parseDialogueLine(line.replace(/<!--[\s\S]*?-->/g, "")) : null;
    if (dialogue) {
      // Each piece is split on its own, so no sentence mixes two voices.
      return dialogue.flatMap(({ speaker, text }) => {
        const clean = speakableLine(text, this.status);
        if (clean === null) return [];
        return splitSentences(clean).map((s) => (speaker ? { text: s, speaker } : { text: s }));
      });
    }
    return splitSentences(speakable.slice(consumed)).map((text) => ({ text }));
  }

  private hint(text: string): void {
    const hint = parseVoiceHint(text.trim().replace(/^>\s*/, ""));
    if (hint) this.hints.push(hint);
  }

  /** Releases the finished sentences of a line that is still being written, when that is safe. */
  private releaseEarly(): string[] {
    if (this.inFence || this.comment || !this.buffer) return [];
    // Code, links, tables, lists, headings, quotes, character labels (**Name:**) and comments
    // can change what the line means: wait for its end.
    if (/[`\[\]<]/.test(this.buffer) || /^\s*([|\-*_#>+~<]|\d+[.)])/.test(this.buffer)) return [];
    const speakable = speakableLine(this.buffer, this.status);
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

  private tag(pieces: Piece[]): Utterance[] {
    return pieces.map(({ text, speaker }) => {
      this.lang = detectLanguage(text, this.lang);
      return speaker ? { text, lang: this.lang, speaker } : { text, lang: this.lang };
    });
  }
}
