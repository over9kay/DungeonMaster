import { expect, test } from "vitest";
import { NaturalVoice } from "../server/naturalVoice.ts";

function setup(over: { exists?: boolean; healthAfter?: number; speakStatus?: number; slowStart?: boolean } = {}) {
  const spawns: string[][] = [];
  const procs: { exit: () => void; killed: boolean }[] = [];
  const speaks: { text: string; signal: AbortSignal | undefined; release: (status?: number) => void }[] = [];
  let healthCalls = 0;
  const voice = new NaturalVoice({
    dir: "C:\\app\\voice-natural",
    port: 4751,
    deps: {
      exists: () => over.exists ?? true,
      spawn: (_command, args) => {
        spawns.push(args);
        let onExit = () => {};
        const proc = { exit: () => onExit(), killed: false };
        procs.push(proc);
        return { on: (_e, cb) => (onExit = cb), kill: () => (proc.killed = true) };
      },
      // slowStart: every wait between two start checks takes one tick, so a test can act in between.
      sleep: over.slowStart ? () => new Promise<void>((r) => setImmediate(r)) : async () => {},
      fetch: ((url: string, init?: RequestInit) => {
        if (url.endsWith("/health")) {
          if (++healthCalls <= (over.healthAfter ?? 0)) return Promise.reject(new Error("ECONNREFUSED"));
          return Promise.resolve(new Response("{}", { status: 200 }));
        }
        return new Promise<Response>((resolve) => {
          speaks.push({
            text: JSON.parse(String(init!.body)).text,
            signal: init!.signal ?? undefined,
            release: (status = over.speakStatus ?? 200) => resolve(new Response(new Uint8Array([7]), { status })),
          });
        });
      }) as unknown as typeof fetch,
    },
  });
  const tick = () => new Promise((r) => setImmediate(r));
  return { voice, spawns, procs, speaks, tick };
}

test("it is only installed when its Python environment exists", () => {
  expect(setup().voice.installed).toBe(true);
  expect(setup({ exists: false }).voice.installed).toBe(false);
});

test("the service starts with the first sentence, once, and is told the Table's process id", async () => {
  const t = setup({ healthAfter: 2 });
  const a = t.voice.speak("One.", "de");
  const b = t.voice.speak("Two.", "de");
  await t.tick();
  await t.tick();
  expect(t.spawns).toEqual([["service.py", "--parent-pid", String(process.pid)]]);
  t.speaks[0].release();
  await a;
  await t.tick();
  t.speaks[1].release();
  expect([...(await b)]).toEqual([7]);
});

test("sentences are sent one at a time, so each one's time limit starts when its turn comes", async () => {
  const t = setup();
  const a = t.voice.speak("One.", "de");
  const b = t.voice.speak("Two.", "en");
  const c = t.voice.speak("Three.", "en");
  await t.tick();
  await t.tick();
  expect(t.speaks.map((s) => s.text)).toEqual(["One."]);
  expect(t.speaks[0].signal).toBeInstanceOf(AbortSignal);
  t.speaks[0].release();
  await a;
  await t.tick();
  expect(t.speaks.map((s) => s.text)).toEqual(["One.", "Two."]);
  t.speaks[1].release();
  await b;
  await t.tick();
  t.speaks[2].release();
  await c;
  expect(t.speaks.map((s) => s.text)).toEqual(["One.", "Two.", "Three."]);
});

test("a failed sentence does not block the ones behind it", async () => {
  const t = setup();
  const a = t.voice.speak("One.", "de");
  const b = t.voice.speak("Two.", "de");
  await t.tick();
  await t.tick();
  t.speaks[0].release(500);
  await expect(a).rejects.toThrow("natural voice failed");
  await t.tick();
  t.speaks[1].release(200);
  expect([...(await b)]).toEqual([7]);
});

test("not installed is an error, and nothing is started", async () => {
  const t = setup({ exists: false });
  await expect(t.voice.speak("One.", "de")).rejects.toThrow("natural voice not installed");
  expect(t.spawns).toHaveLength(0);
});

test("a service that never comes up is killed and reported", async () => {
  const t = setup({ healthAfter: 100000 });
  await expect(t.voice.speak("One.", "de")).rejects.toThrow("natural voice did not start");
  expect(t.procs[0].killed).toBe(true);
});

test("stop ends the service, and the next sentence starts a fresh one", async () => {
  const t = setup();
  const a = t.voice.speak("One.", "de");
  await t.tick();
  await t.tick();
  t.speaks[0].release();
  await a;
  t.voice.stop();
  expect(t.procs[0].killed).toBe(true);
  expect(t.voice.running).toBe(false);
  const b = t.voice.speak("Two.", "de");
  await t.tick();
  await t.tick();
  expect(t.spawns).toHaveLength(2);
  t.speaks[1].release();
  await b;
  expect(t.voice.running).toBe(true);
});

test("stopping while it is still starting does not confuse the next start", async () => {
  const t = setup({ healthAfter: 3, slowStart: true });
  const a = t.voice.speak("One.", "de").catch((e) => e);
  await t.tick();
  t.voice.stop();
  const b = t.voice.speak("Two.", "de");
  // The first sentence gives up (its service was stopped), then the second one's turn comes.
  for (let i = 0; i < 30 && t.speaks.length === 0; i++) await t.tick();
  expect(t.spawns.length).toBe(2);
  expect(t.procs[0].killed).toBe(true);
  expect(t.procs[1].killed).toBe(false);
  t.speaks.at(-1)!.release();
  expect([...(await b)]).toEqual([7]);
  await a;
});

test("a service that died is started again for the next sentence", async () => {
  const t = setup();
  const a = t.voice.speak("One.", "de");
  await t.tick();
  await t.tick();
  t.speaks[0].release();
  await a;
  t.procs[0].exit();
  const b = t.voice.speak("Two.", "de");
  await t.tick();
  await t.tick();
  expect(t.spawns).toHaveLength(2);
  t.speaks[1].release();
  await b;
});
