// Browser-only speech plumbing: plays the GM's sentences and records the players. Thin on purpose;
// the decisions live in voiceQueue.ts and talkKeys.ts.
import { shouldFetch, type Say, type VoiceState } from "./voiceQueue.ts";

/** Plays the sentence the voice state says is playing, and loads the next ones ahead of time. */
export class VoicePlayer {
  private readonly audio = new Audio();
  /** seq -> object URL of the audio, or null when it could not be made. */
  private readonly cache = new Map<number, Promise<string | null>>();
  private currentSeq: number | null = null;
  private held = false;
  private speed = 1;
  private readonly onEnded: (seq: number) => void;

  constructor(onEnded: (seq: number) => void) {
    this.onEnded = onEnded;
    this.audio.preservesPitch = true;
    const finished = () => {
      const seq = this.currentSeq;
      if (seq === null) return;
      this.currentSeq = null;
      this.forget(seq);
      this.onEnded(seq);
    };
    this.audio.addEventListener("ended", finished);
    this.audio.addEventListener("error", finished);
  }

  /** Call after every change of the voice state or the speed. */
  sync(state: VoiceState, speed: number): void {
    this.speed = speed;
    this.audio.defaultPlaybackRate = speed;
    this.audio.playbackRate = speed;
    this.held = state.held;

    const wanted = new Set(shouldFetch(state).map((s) => s.seq));
    for (const say of shouldFetch(state)) this.load(say);
    for (const seq of [...this.cache.keys()]) if (!wanted.has(seq) && seq !== this.currentSeq) this.forget(seq);

    const playing = state.playing;
    if (!playing) {
      this.currentSeq = null;
      this.audio.pause();
      this.audio.removeAttribute("src");
      return;
    }
    if (playing.seq !== this.currentSeq) {
      this.currentSeq = playing.seq;
      this.audio.pause();
      void this.begin(playing.seq);
      return;
    }
    if (this.held) this.audio.pause();
    else if (this.audio.paused && this.audio.src) void this.audio.play().catch(() => {});
  }

  private async begin(seq: number): Promise<void> {
    const url = await this.cache.get(seq);
    if (this.currentSeq !== seq) return;
    if (!url) {
      // No audio for this sentence: skip it rather than stall the rest.
      this.currentSeq = null;
      this.forget(seq);
      return this.onEnded(seq);
    }
    this.audio.src = url;
    this.audio.playbackRate = this.speed;
    if (!this.held) await this.audio.play().catch(() => {});
  }

  private load(say: Say): void {
    if (this.cache.has(say.seq)) return;
    this.cache.set(
      say.seq,
      fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: say.text, lang: say.lang }),
      })
        .then(async (res) => (res.ok ? URL.createObjectURL(await res.blob()) : null))
        .catch(() => null),
    );
  }

  private forget(seq: number): void {
    const entry = this.cache.get(seq);
    this.cache.delete(seq);
    void entry?.then((url) => url && URL.revokeObjectURL(url));
  }
}

/** Records the microphone while a talk key is held. The microphone is asked for once and kept. */
export class Recorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;

  /** False when the browser did not get the microphone. */
  async start(): Promise<boolean> {
    try {
      this.stream ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return false;
    }
    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.addEventListener("dataavailable", (e) => this.chunks.push(e.data));
    this.recorder.start();
    this.startedAt = performance.now();
    return true;
  }

  /** Ends the recording and returns it with its length in seconds; null when nothing was recording. */
  stop(): Promise<{ blob: Blob; seconds: number } | null> {
    const recorder = this.recorder;
    this.recorder = null;
    if (!recorder || recorder.state !== "recording") return Promise.resolve(null);
    const seconds = (performance.now() - this.startedAt) / 1000;
    return new Promise((resolve) => {
      recorder.addEventListener("stop", () => resolve({ blob: new Blob(this.chunks, { type: recorder.mimeType }), seconds }), { once: true });
      recorder.stop();
    });
  }

  /** Lets go of the microphone (the browser's recording indicator goes out). */
  release(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}

/** Sends a recording to be turned into text. Throws when speech is unavailable. */
export async function transcribe(blob: Blob, laneId: number): Promise<string> {
  const res = await fetch(`/api/transcribe?lane=${laneId}`, {
    method: "POST",
    headers: { "Content-Type": blob.type || "audio/webm" },
    body: blob,
  });
  if (!res.ok) throw new Error("speech unavailable");
  const body = (await res.json()) as { text?: unknown };
  return typeof body.text === "string" ? body.text : "";
}
