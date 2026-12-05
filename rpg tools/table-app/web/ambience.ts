// The background sound of the table: what should be heard now, and how loud. Pure logic;
// the audio itself is in ambiencePlayer.ts, the window's choices in useAmbience.ts.

import { isSceneId, type SceneId } from "../shared/ambience.ts";

/** Seconds one scene's sound takes to fade into the next. */
export const CROSSFADE_SECONDS = 3;
/** Seconds the sound takes to go down when the GM starts to speak. */
export const DUCK_SECONDS = 0.3;
/** Seconds the sound takes to come back up after the GM has finished. */
export const RESTORE_SECONDS = 1.5;
/** How long the GM must have been quiet before the sound comes back (no pumping between sentences). */
export const RESTORE_DELAY_MS = 1000;
/** The sound under the GM's voice: about 10 dB down. */
export const DUCK_FACTOR = 0.3;
/** The volume slider's starting point. */
export const DEFAULT_VOLUME = 0.5;

export interface AmbienceInput {
  /** The shared scene, or null for silence. */
  scene: SceneId | null;
  /** This window shows the table (not the start page). */
  onTable: boolean;
  /** This window's Sound button. */
  enabled: boolean;
  /** This window's volume slider, 0..1. */
  volume: number;
  /** This tab holds the voice lock: only that one tab makes any sound. */
  speaker: boolean;
  /** The GM voice is speaking (or about to): the sound goes down. */
  speaking: boolean;
}

export interface AmbienceTarget {
  /** The scene to play, or null for silence (the last one fades out). */
  scene: SceneId | null;
  /** The overall loudness, 0..1. */
  gain: number;
}

export function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return DEFAULT_VOLUME;
  return Math.min(1, Math.max(0, volume));
}

/** The slider is linear to the eye; the ear hears loudness roughly as the square. */
export function volumeToGain(volume: number): number {
  const v = clampVolume(volume);
  return v * v;
}

/** What the window should play now. Silent (null, 0) unless everything says yes. */
export function ambienceTarget(input: AmbienceInput): AmbienceTarget {
  const gain = volumeToGain(input.volume);
  if (!input.scene || !isSceneId(input.scene) || !input.onTable || !input.enabled || !input.speaker || gain <= 0) {
    return { scene: null, gain: 0 };
  }
  return { scene: input.scene, gain: input.speaking ? gain * DUCK_FACTOR : gain };
}

/** Going down is quick (the GM starts to speak), coming back is slow. */
export function rampSeconds(from: number, to: number): number {
  return to < from ? DUCK_SECONDS : RESTORE_SECONDS;
}

/**
 * The points of an equal-power fade from `from` to `to`: two scenes crossfading this way keep
 * about the same loudness halfway through. First point is `from`, last is `to`.
 */
export function fadeCurve(from: number, to: number, points = 32): Float32Array {
  const n = Math.max(2, Math.floor(points));
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (Math.PI / 2);
    curve[i] = to >= from ? from + (to - from) * Math.sin(x) : to + (from - to) * Math.cos(x);
  }
  curve[0] = from;
  curve[n - 1] = to;
  return curve;
}

/** The Sound button as remembered: on unless it was switched off. */
export function parseSoundOn(stored: string | null): boolean {
  return stored !== "0";
}

/** The volume as remembered; anything odd gives the default. */
export function parseVolume(stored: string | null): number {
  if (stored === null || stored.trim() === "") return DEFAULT_VOLUME;
  return clampVolume(Number(stored));
}
