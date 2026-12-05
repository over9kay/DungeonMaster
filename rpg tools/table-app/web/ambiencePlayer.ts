// Plays the background sound of the scene: one looping sound at a time, crossfaded when the scene
// changes, turned down under the GM's voice. What to play is decided in ambience.ts.
// Anything that goes wrong here means silence, never an error on screen.

import { sceneFile, type SceneId } from "../shared/ambience.ts";
import { CROSSFADE_SECONDS, fadeCurve, rampSeconds, type AmbienceTarget } from "./ambience.ts";

/** What the player needs from the browser; tests hand in stand-ins. */
export interface AmbienceDeps {
  createContext: () => AudioContext;
  /** Fetches and decodes one sound file. */
  load: (ctx: AudioContext, url: string) => Promise<AudioBuffer>;
  /** Where the first click or key press is heard (to wake up a sleeping AudioContext). */
  gestureTarget: EventTarget | null;
}

function browserDeps(): AmbienceDeps {
  return {
    createContext: () => {
      const g = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const Ctor = g.AudioContext ?? g.webkitAudioContext;
      if (!Ctor) throw new Error("this browser has no Web Audio");
      return new Ctor();
    },
    load: async (ctx, url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      // A missing file can come back as a web page; then decoding fails, which is handled the same way.
      return await ctx.decodeAudioData(await res.arrayBuffer());
    },
    gestureTarget: typeof window === "undefined" ? null : window,
  };
}

interface Voice {
  scene: SceneId;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

const GESTURES = ["pointerdown", "keydown"] as const;

/** Stops whatever automation a value had and keeps it where it is now. */
function hold(param: AudioParam, now: number): void {
  try {
    if (typeof param.cancelAndHoldAtTime === "function") {
      param.cancelAndHoldAtTime(now);
    } else {
      const v = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(v, now);
    }
  } catch {
    // nothing scheduled that could be held: the ramps below start from the current value anyway
  }
}

export class AmbiencePlayer {
  private readonly deps: AmbienceDeps;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Decoded sounds, one per scene; null when the file could not be loaded. */
  private readonly buffers = new Map<SceneId, Promise<AudioBuffer | null>>();
  /** The scene playing (or loading) now. */
  private scene: SceneId | null = null;
  private current: Voice | null = null;
  /** Sounds fading out; each stops by itself at the end of its fade. */
  private readonly fading = new Set<Voice>();
  /** The master loudness last asked for. */
  private gain = 0;
  /** Counts scene changes: a sound that finishes loading after a newer change is not started. */
  private generation = 0;
  private closed = false;
  private broken = false;
  private listening = false;

  constructor(deps?: Partial<AmbienceDeps>) {
    this.deps = { ...browserDeps(), ...deps };
  }

  /** Brings the sound to what is wanted now. Cheap to call on every change. */
  sync(target: AmbienceTarget): void {
    if (this.closed) return;
    const gain = Number.isFinite(target.gain) ? Math.min(1, Math.max(0, target.gain)) : 0;
    if (target.scene === null) {
      // Silence: the scene's own 3 s fade does the work; the master stays as it was so it is not cut short.
      if (this.scene !== null) {
        this.scene = null;
        this.generation++;
        this.fadeOutCurrent();
      }
      return;
    }
    // Nothing to hear yet: no AudioContext is made for it.
    if (!this.ctx && gain <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.setMaster(gain);
    if (target.scene !== this.scene) {
      this.scene = target.scene;
      this.fadeOutCurrent();
      void this.start(target.scene, ++this.generation);
    }
  }

  /** Silence at once and let go of everything (the window is closing). */
  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    this.generation++;
    this.scene = null;
    for (const v of [...this.fading, ...(this.current ? [this.current] : [])]) this.drop(v);
    this.fading.clear();
    this.current = null;
    this.stopListening();
    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    if (ctx) void ctx.close().catch(() => {});
  }

  /** How many sounds are playing or fading out (for tests). */
  get activeSources(): number {
    return this.fading.size + (this.current ? 1 : 0);
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (this.broken) return null;
    try {
      const ctx = this.deps.createContext();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.gain = 0;
      // The browser lets sound start only after the players have clicked or pressed a key once.
      if (ctx.state === "suspended") this.listen();
      return ctx;
    } catch (err) {
      this.broken = true;
      console.warn("Background sound is not available:", err);
      return null;
    }
  }

  private readonly wake = () => {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "suspended") return this.stopListening();
    ctx.resume().then(
      () => {
        if (ctx.state !== "suspended") this.stopListening();
      },
      () => {},
    );
  };

  private listen(): void {
    const target = this.deps.gestureTarget;
    if (this.listening || !target) return;
    this.listening = true;
    for (const type of GESTURES) target.addEventListener(type, this.wake, { capture: true });
  }

  private stopListening(): void {
    const target = this.deps.gestureTarget;
    if (!this.listening || !target) return;
    this.listening = false;
    for (const type of GESTURES) target.removeEventListener(type, this.wake, { capture: true });
  }

  /** Down quickly (the GM speaks), up slowly. */
  private setMaster(gain: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || gain === this.gain) return;
    const from = this.gain;
    this.gain = gain;
    try {
      const now = ctx.currentTime;
      hold(master.gain, now);
      master.gain.setTargetAtTime(gain, now, rampSeconds(from, gain) / 3);
    } catch {
      try {
        master.gain.value = gain;
      } catch {
        // leave it
      }
    }
  }

  /** An equal-power fade of one sound to `to`, as a few straight ramps (these never clash with each other). */
  private fade(v: Voice, to: number, seconds: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const param = v.gain.gain;
    try {
      const now = ctx.currentTime;
      const from = param.value;
      hold(param, now);
      param.setValueAtTime(from, now);
      const curve = fadeCurve(from, to, 12);
      for (let i = 1; i < curve.length; i++) param.linearRampToValueAtTime(curve[i], now + (seconds * i) / (curve.length - 1));
    } catch {
      try {
        param.value = to;
      } catch {
        // leave it
      }
    }
  }

  private fadeOutCurrent(): void {
    const v = this.current;
    const ctx = this.ctx;
    this.current = null;
    if (!v) return;
    if (!ctx) return this.drop(v);
    this.fading.add(v);
    this.fade(v, 0, CROSSFADE_SECONDS);
    v.source.onended = () => this.drop(v);
    try {
      v.source.stop(ctx.currentTime + CROSSFADE_SECONDS + 0.05);
    } catch {
      this.drop(v);
    }
  }

  /** Stops one sound now and takes it out of the graph. */
  private drop(v: Voice): void {
    this.fading.delete(v);
    v.source.onended = null;
    try {
      v.source.stop();
    } catch {
      // already stopped
    }
    try {
      v.source.disconnect();
      v.gain.disconnect();
    } catch {
      // already disconnected
    }
  }

  private buffer(scene: SceneId, ctx: AudioContext): Promise<AudioBuffer | null> {
    let p = this.buffers.get(scene);
    if (!p) {
      p = this.deps.load(ctx, sceneFile(scene)).catch((err) => {
        console.warn(`Background sound "${scene}" could not be loaded:`, err);
        return null;
      });
      this.buffers.set(scene, p);
    }
    return p;
  }

  private async start(scene: SceneId, generation: number): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    const buffer = await this.buffer(scene, ctx);
    // Changed again (or closed) while loading: this sound is not wanted any more.
    if (!buffer || generation !== this.generation || this.closed || this.ctx !== ctx || !this.master) return;
    let v: Voice | null = null;
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(this.master);
      v = { scene, source, gain };
      source.start();
    } catch (err) {
      if (v) this.drop(v);
      console.warn(`Background sound "${scene}" could not be played:`, err);
      return;
    }
    this.current = v;
    this.fade(v, 1, CROSSFADE_SECONDS);
  }
}
