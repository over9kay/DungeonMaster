// The order in which the GM's sentences are spoken. Pure logic; the audio itself is in speechClient.ts.

export interface Say {
  gmId: string;
  seq: number;
  text: string;
  lang: "de" | "en";
  /** The character who says it, if any. */
  speaker?: string;
  /** A character's own voice; absent for the narrator. */
  voice?: string;
}

/** A sentence joined onto the one before is never longer than this. */
const MAX_JOINED = 400;
/** How many sentences have their audio loaded ahead (see shouldFetch). */
const FETCH_AHEAD = 3;

export interface VoiceState {
  /** The GM voice button. */
  enabled: boolean;
  /** A talk key is down: the GM waits. */
  held: boolean;
  /** Waiting sentences, in order. */
  queue: Say[];
  playing: Say | null;
  /** Highest sentence number ever seen, spoken or not. */
  lastSeq: number;
}

export const initialVoice: VoiceState = { enabled: false, held: false, queue: [], playing: null, lastSeq: 0 };

function advance(v: VoiceState): VoiceState {
  if (v.playing || v.held || v.queue.length === 0) return v;
  return { ...v, playing: v.queue[0], queue: v.queue.slice(1) };
}

/** A new sentence arrived. Seen-before sentences are ignored; with the voice off it is only noted. */
export function enqueue(v: VoiceState, say: Say): VoiceState {
  if (say.seq <= v.lastSeq) return v;
  const seen = { ...v, lastSeq: say.seq };
  if (!v.enabled) return seen;
  // In a backlog, a sentence whose audio is not asked for yet takes the new one along: fewer, longer
  // requests keep the online voices inside their free rate. The first sentence is never held back.
  const tail = v.queue.at(-1);
  const tailIndex = v.queue.length - 1 + (v.playing ? 1 : 0);
  if (tail && tailIndex >= FETCH_AHEAD && tail.gmId === say.gmId && tail.lang === say.lang && tail.voice === say.voice) {
    const text = `${tail.text} ${say.text}`;
    if (text.length <= MAX_JOINED) return advance({ ...seen, queue: [...v.queue.slice(0, -1), { ...tail, text, seq: say.seq }] });
  }
  return advance({ ...seen, queue: [...v.queue, say] });
}

/** The playing sentence ended (or could not be played). */
export function next(v: VoiceState): VoiceState {
  return advance({ ...v, playing: null });
}

/** Off: silence now, and nothing waiting is ever spoken later. */
export function setEnabled(v: VoiceState, on: boolean): VoiceState {
  return on ? { ...v, enabled: true } : { ...v, enabled: false, queue: [], playing: null };
}

/** While held the current sentence is paused by the player and the queue does not move on. */
export function setHeld(v: VoiceState, held: boolean): VoiceState {
  return advance({ ...v, held });
}

/** Leaving the table: forget what was waiting and start counting sentences afresh. */
export function resetVoice(v: VoiceState): VoiceState {
  return { ...v, queue: [], playing: null, lastSeq: 0 };
}

/** The sentences whose audio should be loaded now: the playing one and the next two. */
export function shouldFetch(v: VoiceState): Say[] {
  return [...(v.playing ? [v.playing] : []), ...v.queue].slice(0, FETCH_AHEAD);
}
