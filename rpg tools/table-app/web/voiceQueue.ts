// The order in which the GM's sentences are spoken. Pure logic; the audio itself is in speechClient.ts.

export interface Say {
  gmId: string;
  seq: number;
  text: string;
  lang: "de" | "en";
}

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
  return [...(v.playing ? [v.playing] : []), ...v.queue].slice(0, 3);
}
