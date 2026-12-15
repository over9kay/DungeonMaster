import { expect, test } from "vitest";
import { SpeechService, type SpeechStatus } from "../server/voice/speechService.ts";

interface FakeProc {
  exit: (code: number | null) => void;
  killed: boolean;
}

function setup(over: { exists?: boolean; health?: string[] } = {}) {
  const procs: FakeProc[] = [];
  const timers: { cb: () => void; ms: number }[] = [];
  const requests: { url: string; init?: RequestInit }[] = [];
  const health = [...(over.health ?? ["ready"])];
  let speakStatus = 200;
  let transcribeAnswer: unknown = { text: "ich lausche", language: "de" };

  const service = new SpeechService({
    dir: "C:\\app\\speech",
    port: 4749,
    deps: {
      exists: () => over.exists ?? true,
      spawn: () => {
        let onExit: (code: number | null) => void = () => {};
        const proc: FakeProc = { exit: (code) => onExit(code), killed: false };
        procs.push(proc);
        return { on: (_event, cb) => (onExit = cb), kill: () => (proc.killed = true) };
      },
      setTimeout: (cb, ms) => timers.push({ cb, ms }),
      fetch: (async (url: string, init?: RequestInit) => {
        requests.push({ url, init });
        if (url.endsWith("/health")) {
          const status = health.length > 1 ? health.shift()! : health[0];
          if (status === "down") throw new Error("ECONNREFUSED");
          return new Response(JSON.stringify({ status }), { status: 200 });
        }
        if (url.endsWith("/speak")) return new Response(new Uint8Array([82, 73, 70, 70]), { status: speakStatus });
        if (url.endsWith("/transcribe")) return new Response(JSON.stringify(transcribeAnswer), { status: 200 });
        return new Response("", { status: 404 });
      }) as unknown as typeof fetch,
    },
  });
  const statuses: SpeechStatus[] = [];
  service.on("status", (s) => statuses.push(s));

  /** Runs the pending timers of the given delay once, and lets their async work finish. */
  const runTimers = async (ms: number) => {
    const due = timers.filter((t) => t.ms === ms);
    for (const t of due) timers.splice(timers.indexOf(t), 1);
    for (const t of due) t.cb();
    await new Promise((r) => setImmediate(r));
  };
  return { service, procs, timers, requests, statuses, runTimers, setSpeakStatus: (n: number) => (speakStatus = n), setTranscribe: (a: unknown) => (transcribeAnswer = a) };
}

async function ready(t: ReturnType<typeof setup>) {
  t.service.start();
  for (let i = 0; i < 5 && t.service.status !== "ready"; i++) await t.runTimers(1000);
  expect(t.service.status).toBe("ready");
}

test("without a Python environment speech is off and nothing is started", () => {
  const t = setup({ exists: false });
  t.service.start();
  expect(t.service.status).toBe("off");
  expect(t.service.reason).toBe("Speech is not installed on this PC.");
  expect(t.procs).toHaveLength(0);
});

test("goes from loading to ready when health says ready", async () => {
  const t = setup({ health: ["down", "loading", "ready"] });
  t.service.start();
  expect(t.service.status).toBe("loading");
  expect(t.service.reason).toBe("Speech is warming up…");
  await t.runTimers(1000);
  await t.runTimers(1000);
  expect(t.service.status).toBe("loading");
  await t.runTimers(1000);
  expect(t.service.status).toBe("ready");
  expect(t.service.reason).toBe("");
  expect(t.statuses).toEqual(["loading", "ready"]);
});

test("requests are refused until ready", async () => {
  const t = setup({ health: ["loading"] });
  t.service.start();
  await expect(t.service.speak("x", "de")).rejects.toThrow("speech not ready");
  await expect(t.service.transcribe(new Uint8Array(2000), "audio/webm", [])).rejects.toThrow("speech not ready");
});

test("speak posts text and language and returns the audio bytes", async () => {
  const t = setup();
  await ready(t);
  const bytes = await t.service.speak("Hallo", "de");
  expect([...bytes]).toEqual([82, 73, 70, 70]);
  const req = t.requests.find((r) => r.url.endsWith("/speak"))!;
  expect(req.url).toBe("http://127.0.0.1:4749/speak");
  expect(JSON.parse(String(req.init!.body))).toEqual({ text: "Hallo", lang: "de" });
});

test("transcribe sends hints and returns text", async () => {
  const t = setup();
  await ready(t);
  const result = await t.service.transcribe(new Uint8Array(2000), "audio/webm", ["Bear", "Wolf", "Izzara"]);
  expect(result).toEqual({ text: "ich lausche", language: "de" });
  const form = t.requests.find((r) => r.url.endsWith("/transcribe"))!.init!.body as FormData;
  expect(form.get("hints")).toBe("Bear, Wolf, Izzara");
  expect((form.get("audio") as Blob).size).toBe(2000);
});

test("hints are cut to 300 characters", async () => {
  const t = setup();
  await ready(t);
  await t.service.transcribe(new Uint8Array(2000), "audio/webm", Array.from({ length: 100 }, (_, i) => `Name${i}`));
  const form = t.requests.find((r) => r.url.endsWith("/transcribe"))!.init!.body as FormData;
  expect(String(form.get("hints")).length).toBeLessThanOrEqual(300);
});

test("an odd answer from the recogniser becomes empty text, not a crash", async () => {
  const t = setup();
  await ready(t);
  t.setTranscribe({ nonsense: true });
  expect(await t.service.transcribe(new Uint8Array(2000), "audio/webm", [])).toEqual({ text: "", language: "" });
});

test("a crash is reported and one restart is scheduled", async () => {
  const t = setup();
  await ready(t);
  t.procs[0].exit(1);
  expect(t.service.status).toBe("failed");
  expect(t.service.reason).toBe("Speech stopped working. The Table is trying to bring it back.");
  expect(t.procs).toHaveLength(1);
  await t.runTimers(5000);
  expect(t.procs).toHaveLength(2);
  await t.runTimers(1000);
  expect(t.service.status).toBe("ready");
});

test("after three failed starts it gives up plainly", async () => {
  const t = setup({ health: ["down"] });
  t.service.start();
  t.procs[0].exit(1);
  await t.runTimers(5000);
  t.procs[1].exit(1);
  await t.runTimers(5000);
  t.procs[2].exit(1);
  await t.runTimers(5000);
  expect(t.procs).toHaveLength(3);
  expect(t.service.status).toBe("failed");
  expect(t.service.reason).toBe("Speech could not be started. You can keep playing by typing.");
});

test("a ready service that crashes later gets its three tries again", async () => {
  const t = setup();
  await ready(t);
  for (let i = 0; i < 3; i++) {
    t.procs.at(-1)!.exit(1);
    await t.runTimers(5000);
    await t.runTimers(1000);
    expect(t.service.status).toBe("ready");
  }
  expect(t.procs).toHaveLength(4);
});

test("every request to the service carries a time limit", async () => {
  const t = setup();
  await ready(t);
  await t.service.speak("Hallo", "de");
  await t.service.transcribe(new Uint8Array(2000), "audio/webm", []);
  for (const route of ["/speak", "/transcribe"]) {
    const req = t.requests.find((r) => r.url.endsWith(route))!;
    expect(req.init!.signal).toBeInstanceOf(AbortSignal);
  }
});

test("a failing answer rejects with speech failed", async () => {
  const t = setup();
  await ready(t);
  t.setSpeakStatus(500);
  await expect(t.service.speak("x", "en")).rejects.toThrow("speech failed");
});

test("stop kills the process and prevents a restart", async () => {
  const t = setup();
  await ready(t);
  t.service.stop();
  expect(t.procs[0].killed).toBe(true);
  t.procs[0].exit(null);
  await t.runTimers(5000);
  expect(t.procs).toHaveLength(1);
  expect(t.service.status).toBe("off");
});

test("speech installed from the window runs its own Python, with the code from the program and its own voices", () => {
  const spawns: { command: string; args: string[]; cwd: string; env?: Record<string, string> }[] = [];
  let place: { python: string; codeDir: string; voicesDir?: string; modelsDir?: string } | null = null;
  const service = new SpeechService({
    dir: "C:\\app\\speech",
    port: 4749,
    locate: () => place,
    deps: {
      exists: () => true,
      spawn: (command, args, cwd, env) => {
        spawns.push({ command, args, cwd, env });
        return { on: () => {}, kill: () => {} };
      },
      setTimeout: () => {},
      fetch: (async () => new Response("{}")) as unknown as typeof fetch,
    },
  });
  // Not installed yet (the old place is not looked at once the Table says where add-ons are).
  service.start();
  expect(service.status).toBe("off");
  expect(spawns).toEqual([]);
  place = { python: "C:\\addons\\speech\\venv\\Scripts\\python.exe", codeDir: "C:\\app\\speech", voicesDir: "C:\\addons\\speech\\voices" };
  service.start();
  expect(spawns).toEqual([
    { command: "C:\\addons\\speech\\venv\\Scripts\\python.exe", args: ["service.py", "--parent-pid", String(process.pid)], cwd: "C:\\app\\speech", env: { LEMURIA_VOICES: "C:\\addons\\speech\\voices" } },
  ]);
  service.stop();
  // Installed from the window, its models are downloaded into its own folder (so removing it frees them).
  place = { ...place, modelsDir: "C:\\addons\\speech\\models" };
  service.start();
  expect(spawns.at(-1)!.env).toEqual({ LEMURIA_VOICES: "C:\\addons\\speech\\voices", HF_HOME: "C:\\addons\\speech\\models" });
  service.stop();
});
