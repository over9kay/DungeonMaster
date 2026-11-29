import { expect, test } from "vitest";
import {
  ambienceTarget,
  clampVolume,
  DEFAULT_VOLUME,
  DUCK_FACTOR,
  DUCK_SECONDS,
  fadeCurve,
  parseSoundOn,
  parseVolume,
  rampSeconds,
  RESTORE_SECONDS,
  volumeToGain,
  type AmbienceInput,
} from "../web/ambience.ts";

const on: AmbienceInput = { scene: "tavern", onTable: true, enabled: true, volume: 1, speaker: true, speaking: false };

test("plays the scene at full volume when everything says yes", () => {
  expect(ambienceTarget(on)).toEqual({ scene: "tavern", gain: 1 });
});

test("silent when off, not the speaker tab, off the table, no scene or volume zero", () => {
  const silent = { scene: null, gain: 0 };
  expect(ambienceTarget({ ...on, enabled: false })).toEqual(silent);
  expect(ambienceTarget({ ...on, speaker: false })).toEqual(silent);
  expect(ambienceTarget({ ...on, onTable: false })).toEqual(silent);
  expect(ambienceTarget({ ...on, scene: null })).toEqual(silent);
  expect(ambienceTarget({ ...on, volume: 0 })).toEqual(silent);
  expect(ambienceTarget({ ...on, scene: "disco" as never })).toEqual(silent);
});

test("volume follows a square curve and is clamped", () => {
  expect(volumeToGain(0.5)).toBeCloseTo(0.25);
  expect(volumeToGain(2)).toBe(1);
  expect(volumeToGain(-1)).toBe(0);
  expect(ambienceTarget({ ...on, volume: 0.5 }).gain).toBeCloseTo(0.25);
  expect(clampVolume(Number.NaN)).toBe(DEFAULT_VOLUME);
});

test("ducked under the GM's voice by about 10 dB", () => {
  const t = ambienceTarget({ ...on, volume: 0.5, speaking: true });
  expect(t.scene).toBe("tavern");
  expect(t.gain).toBeCloseTo(0.25 * DUCK_FACTOR);
  expect(20 * Math.log10(DUCK_FACTOR)).toBeLessThan(-9);
  expect(20 * Math.log10(DUCK_FACTOR)).toBeGreaterThan(-12);
});

test("down fast, up slow", () => {
  expect(rampSeconds(1, 0.3)).toBe(DUCK_SECONDS);
  expect(rampSeconds(0.3, 1)).toBe(RESTORE_SECONDS);
  expect(DUCK_SECONDS).toBeLessThan(RESTORE_SECONDS);
});

test("fade curves run from start to end, equal power in the middle", () => {
  const up = fadeCurve(0, 1, 33);
  const down = fadeCurve(1, 0, 33);
  expect(up[0]).toBe(0);
  expect(up[32]).toBe(1);
  expect(down[0]).toBe(1);
  expect(down[32]).toBe(0);
  // Halfway through a crossfade the two together keep the power.
  expect(up[16] ** 2 + down[16] ** 2).toBeCloseTo(1, 5);
  for (let i = 1; i < 33; i++) expect(up[i]).toBeGreaterThanOrEqual(up[i - 1]);
  const partial = fadeCurve(0.4, 0, 5);
  expect(partial[0]).toBeCloseTo(0.4);
  expect(partial[4]).toBe(0);
  expect(fadeCurve(0, 1, 1)).toHaveLength(2);
});

test("remembered choices: sound on unless switched off; odd volumes give the default", () => {
  expect(parseSoundOn(null)).toBe(true);
  expect(parseSoundOn("1")).toBe(true);
  expect(parseSoundOn("0")).toBe(false);
  expect(parseVolume(null)).toBe(DEFAULT_VOLUME);
  expect(parseVolume("")).toBe(DEFAULT_VOLUME);
  expect(parseVolume("abc")).toBe(DEFAULT_VOLUME);
  expect(parseVolume("0.8")).toBe(0.8);
  expect(parseVolume("3")).toBe(1);
  expect(parseVolume("0")).toBe(0);
});
