import { expect, test } from "vitest";
import { enqueue, initialVoice, next, resetVoice, setEnabled, setHeld, shouldFetch, type Say } from "../web/voiceQueue.ts";

const say = (seq: number, text = "x"): Say => ({ gmId: "g1", seq, text, lang: "en" });
const on = setEnabled(initialVoice, true);

test("the voice starts switched off", () => {
  expect(initialVoice).toEqual({ enabled: false, held: false, queue: [], playing: null, lastSeq: 0 });
});

test("nothing is queued while the voice is off", () => {
  const v = enqueue(initialVoice, say(1));
  expect(v.queue).toEqual([]);
  expect(v.playing).toBeNull();
});

test("the first sentence starts at once, later ones wait in order", () => {
  let v = enqueue(enqueue(enqueue(on, say(1)), say(2)), say(3));
  expect(v.playing?.seq).toBe(1);
  expect(v.queue.map((s) => s.seq)).toEqual([2, 3]);
  v = next(v);
  expect(v.playing?.seq).toBe(2);
  expect(v.queue.map((s) => s.seq)).toEqual([3]);
  v = next(next(v));
  expect(v.playing).toBeNull();
  expect(v.queue).toEqual([]);
});

test("a sentence is never accepted twice", () => {
  let v = enqueue(on, say(1));
  v = enqueue(v, say(1));
  expect(v.queue).toEqual([]);
  v = next(v);
  expect(enqueue(v, say(1)).playing).toBeNull();
});

test("sentences that arrived while the voice was off are never spoken later", () => {
  let v = enqueue(initialVoice, say(1));
  v = enqueue(v, say(2));
  v = setEnabled(v, true);
  expect(v.playing).toBeNull();
  expect(enqueue(v, say(2)).playing).toBeNull();
  expect(enqueue(v, say(3)).playing?.seq).toBe(3);
});

test("muting silences at once and leaves no backlog for later", () => {
  let v = enqueue(enqueue(on, say(1)), say(2));
  v = setEnabled(v, false);
  expect(v.playing).toBeNull();
  expect(v.queue).toEqual([]);
  v = setEnabled(v, true);
  expect(v.playing).toBeNull();
  expect(enqueue(v, say(2)).playing).toBeNull();
  expect(enqueue(v, say(3)).playing?.seq).toBe(3);
});

test("holding a talk key keeps the current sentence and stops the queue from advancing", () => {
  let v = enqueue(enqueue(on, say(1)), say(2));
  v = setHeld(v, true);
  expect(v.playing?.seq).toBe(1);
  v = next(v);
  expect(v.playing).toBeNull();
  expect(v.queue.map((s) => s.seq)).toEqual([2]);
  v = setHeld(v, false);
  expect(v.playing?.seq).toBe(2);
  expect(v.queue).toEqual([]);
});

test("a sentence arriving while a key is held waits", () => {
  let v = setHeld(on, true);
  v = enqueue(v, say(1));
  expect(v.playing).toBeNull();
  expect(v.queue.map((s) => s.seq)).toEqual([1]);
  expect(setHeld(v, false).playing?.seq).toBe(1);
});

test("a new evening's sentences are accepted after a reset, and the voice stays on", () => {
  let v = next(enqueue(on, say(5)));
  expect(enqueue(v, say(1)).playing).toBeNull();
  v = resetVoice(enqueue(v, say(6)));
  expect(v).toMatchObject({ enabled: true, playing: null, queue: [], lastSeq: 0 });
  expect(enqueue(v, say(1)).playing?.seq).toBe(1);
});

test("prefetch covers the playing sentence and the next two", () => {
  let v = on;
  for (const n of [1, 2, 3, 4]) v = enqueue(v, say(n));
  expect(shouldFetch(v).map((s) => s.seq)).toEqual([1, 2, 3]);
  expect(shouldFetch(initialVoice)).toEqual([]);
});

test("reducers do not change the state they were given", () => {
  const v = enqueue(enqueue(on, say(1)), say(2));
  const before = JSON.stringify(v);
  enqueue(v, say(3));
  next(v);
  setEnabled(v, false);
  setHeld(v, true);
  expect(JSON.stringify(v)).toBe(before);
});

// ---------- joining sentences in a backlog ----------

/** Sentences 1-4 queued: 1 plays, 2 and 3 are being loaded, 4 is not asked for yet. */
const backlog = (four: Partial<Say> = {}) => {
  let v = on;
  for (const n of [1, 2, 3]) v = enqueue(v, say(n, `S${n}.`));
  return enqueue(v, { ...say(4, "S4."), ...four });
};

test("a sentence outside the loading window takes the next one along, keeping the higher number", () => {
  const v = enqueue(backlog(), say(5, "S5."));
  expect(v.queue.map((s) => s.seq)).toEqual([2, 3, 5]);
  expect(v.queue.at(-1)!.text).toBe("S4. S5.");
  expect(v.lastSeq).toBe(5);
  // Seen-before numbers stay ignored after a join.
  expect(enqueue(v, say(4, "again")).queue).toEqual(v.queue);
});

test("sentences being loaded or played are never joined", () => {
  let v = on;
  for (const n of [1, 2, 3]) v = enqueue(v, say(n));
  expect(v.queue.map((s) => s.seq)).toEqual([2, 3]);
  // Nothing plays while a talk key is held: the first three in the queue are the loading window.
  let held = setHeld(setEnabled(initialVoice, true), true);
  for (const n of [1, 2, 3, 4]) held = enqueue(held, say(n));
  expect(held.queue.map((s) => s.seq)).toEqual([1, 2, 3, 4]);
});

test("only the same reply, language and voice are joined, and never beyond 400 characters", () => {
  expect(enqueue(backlog(), { ...say(5), gmId: "g2" }).queue).toHaveLength(4);
  expect(enqueue(backlog(), { ...say(5), lang: "de" }).queue).toHaveLength(4);
  expect(enqueue(backlog(), { ...say(5), voice: "azure:en-GB-ThomasNeural" }).queue).toHaveLength(4);
  expect(enqueue(backlog({ voice: "azure:en-GB-ThomasNeural" }), { ...say(5, "Go."), voice: "azure:en-GB-ThomasNeural" }).queue.at(-1)).toMatchObject({ text: "S4. Go.", voice: "azure:en-GB-ThomasNeural", seq: 5 });
  expect(enqueue(backlog({ text: "a".repeat(390) }), say(5, "b".repeat(10))).queue).toHaveLength(4);
  expect(enqueue(backlog({ text: "a".repeat(389) }), say(5, "b".repeat(10))).queue).toHaveLength(3);
});
