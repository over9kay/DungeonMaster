import { expect, test } from "vitest";
import { PictureError, type PictureRequest } from "../server/pictures/cloudflare.ts";
import { LocalPainter, SwitchingPainter, type PictureSource } from "../server/pictures/localPainter.ts";

const req = (over: Partial<PictureRequest> = {}): PictureRequest => ({ prompt: "A vault.", width: 1280, height: 768, references: [Buffer.from("ref")], ...over });
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]);

function local(over: { exists?: boolean; healthAfter?: number; paintStatus?: number; paintThrows?: boolean } = {}) {
  const spawns: { command: string; args: string[]; cwd: string }[] = [];
  const procs: { exit: () => void; killed: boolean }[] = [];
  const requests: { url: string; init?: RequestInit }[] = [];
  let healthCalls = 0;
  let sleeps = 0;
  const painter = new LocalPainter({
    dir: "C:\\app\\pictures-local",
    port: 4750,
    deps: {
      exists: () => over.exists ?? true,
      spawn: (command, args, cwd) => {
        spawns.push({ command, args, cwd });
        let onExit = () => {};
        const proc = { exit: () => onExit(), killed: false };
        procs.push(proc);
        return { on: (_e, cb) => (onExit = cb), kill: () => (proc.killed = true) };
      },
      sleep: async () => void sleeps++,
      fetch: (async (url: string, init?: RequestInit) => {
        requests.push({ url, init });
        if (url.endsWith("/health")) {
          if (++healthCalls <= (over.healthAfter ?? 0)) throw new Error("ECONNREFUSED");
          return new Response(JSON.stringify({ status: "ready" }), { status: 200 });
        }
        if (over.paintThrows) throw new Error("socket hang up");
        return new Response(jpeg, { status: over.paintStatus ?? 200, headers: { "content-type": "image/jpeg" } });
      }) as unknown as typeof fetch,
    },
  });
  return { painter, spawns, procs, requests, sleeps: () => sleeps };
}

// ---------- the painter on this PC ----------

test("it is only installed when its Python environment exists", () => {
  expect(local().painter.installed).toBe(true);
  expect(local({ exists: false }).painter.installed).toBe(false);
});

test("the service is started only when the first picture is asked for, and then reused", async () => {
  const t = local({ healthAfter: 2 });
  expect(t.spawns).toHaveLength(0);
  expect(Buffer.compare(await t.painter.generate(req()), jpeg)).toBe(0);
  expect(t.spawns).toHaveLength(1);
  expect(t.spawns[0]).toMatchObject({ command: "C:\\app\\pictures-local\\.venv\\Scripts\\python.exe", args: ["service.py", "--parent-pid", String(process.pid)], cwd: "C:\\app\\pictures-local" });
  expect(t.sleeps()).toBe(2);
  await t.painter.generate(req());
  expect(t.spawns).toHaveLength(1);
});

test("it sends the prompt and a size the model handles, and no reference pictures", async () => {
  const t = local();
  await t.painter.generate(req({ width: 1280, height: 768 }));
  await t.painter.generate(req({ width: 1024, height: 1024 }));
  await t.painter.generate(req({ width: 768, height: 1280 }));
  const paints = t.requests.filter((r) => r.url.endsWith("/paint"));
  expect(paints.map((p) => JSON.parse(String(p.init!.body)))).toEqual([
    { prompt: "A vault.", width: 1024, height: 640 },
    { prompt: "A vault.", width: 768, height: 768 },
    { prompt: "A vault.", width: 640, height: 1024 },
  ]);
  expect(paints[0].url).toBe("http://127.0.0.1:4750/paint");
  expect(paints[0].init!.signal).toBeInstanceOf(AbortSignal);
});

test("it uses the shorter prompt written for it when there is one", async () => {
  const t = local();
  await t.painter.generate(req({ localPrompt: "Short and plain." }));
  expect(JSON.parse(String(t.requests.find((r) => r.url.endsWith("/paint"))!.init!.body)).prompt).toBe("Short and plain.");
});

test("two pictures asked for while it is starting share one start", async () => {
  const t = local({ healthAfter: 3 });
  await Promise.all([t.painter.generate(req()), t.painter.generate(req())]);
  expect(t.spawns).toHaveLength(1);
});

test("not installed, never ready, or a failed picture each give one plain sentence", async () => {
  await expect(local({ exists: false }).painter.generate(req())).rejects.toThrow("Pictures on this PC are not installed.");
  const never = local({ healthAfter: 100000 });
  const err = await never.painter.generate(req()).catch((e) => e);
  expect(err).toBeInstanceOf(PictureError);
  expect(err.message).toBe("The picture maker on this PC did not start.");
  expect(never.procs[0].killed).toBe(true);
  await expect(local({ paintStatus: 500 }).painter.generate(req())).rejects.toThrow("This PC could not paint the picture.");
  await expect(local({ paintThrows: true }).painter.generate(req())).rejects.toThrow("This PC could not paint the picture.");
});

test("a service that died is started again for the next picture", async () => {
  const t = local();
  await t.painter.generate(req());
  t.procs[0].exit();
  await t.painter.generate(req());
  expect(t.spawns).toHaveLength(2);
});

test("stop ends the service", async () => {
  const t = local();
  await t.painter.generate(req());
  t.painter.stop();
  expect(t.procs[0].killed).toBe(true);
});

// ---------- choosing between Cloudflare and this PC ----------

function switching(opts: { source: PictureSource; cloudKey?: boolean; cloudError?: string; localInstalled?: boolean; localError?: string }) {
  const calls: string[] = [];
  const saved: PictureSource[] = [];
  const painter = new SwitchingPainter({
    source: opts.source,
    onSource: (s) => saved.push(s),
    cloud: {
      get available() {
        return opts.cloudKey ?? true;
      },
      generate: async () => {
        calls.push("cloud");
        if (opts.cloudError) throw new PictureError(opts.cloudError);
        return Buffer.from("CLOUD");
      },
    },
    local: {
      get installed() {
        return opts.localInstalled ?? true;
      },
      generate: async () => {
        calls.push("local");
        if (opts.localError) throw new PictureError(opts.localError);
        return Buffer.from("LOCAL");
      },
    },
  });
  return { painter, calls, saved };
}

test("each fixed choice uses only its own painter", async () => {
  const c = switching({ source: "cloudflare" });
  expect(String(await c.painter.generate(req()))).toBe("CLOUD");
  expect(c.calls).toEqual(["cloud"]);
  const l = switching({ source: "local" });
  expect(String(await l.painter.generate(req()))).toBe("LOCAL");
  expect(l.calls).toEqual(["local"]);
});

test("a fixed choice does not quietly fall back when it fails", async () => {
  const c = switching({ source: "cloudflare", cloudError: "Today's free pictures are used up. They come back tomorrow." });
  await expect(c.painter.generate(req())).rejects.toThrow("Today's free pictures are used up");
  expect(c.calls).toEqual(["cloud"]);
});

test("automatic uses Cloudflare while it works", async () => {
  const a = switching({ source: "auto" });
  expect(String(await a.painter.generate(req()))).toBe("CLOUD");
  expect(a.painter.takeNote()).toBeNull();
});

test("automatic paints on this PC when Cloudflare cannot, and says so once", async () => {
  const a = switching({ source: "auto", cloudError: "Today's free pictures are used up. They come back tomorrow." });
  expect(String(await a.painter.generate(req()))).toBe("LOCAL");
  expect(a.calls).toEqual(["cloud", "local"]);
  expect(a.painter.takeNote()).toBe("Today's free pictures are used up. They come back tomorrow. This one was painted on this PC instead.");
  expect(a.painter.takeNote()).toBeNull();
});

test("automatic without a Cloudflare key goes straight to this PC", async () => {
  const a = switching({ source: "auto", cloudKey: false });
  expect(String(await a.painter.generate(req()))).toBe("LOCAL");
  expect(a.calls).toEqual(["local"]);
  expect(a.painter.takeNote()).toBeNull();
});

test("automatic without local pictures installed reports Cloudflare's own reason", async () => {
  const a = switching({ source: "auto", cloudError: "The picture service refused this picture.", localInstalled: false });
  await expect(a.painter.generate(req())).rejects.toThrow("The picture service refused this picture.");
  expect(a.calls).toEqual(["cloud"]);
});

test("when both fail in automatic, the local reason is reported", async () => {
  const a = switching({ source: "auto", cloudError: "Today's free pictures are used up. They come back tomorrow.", localError: "This PC could not paint the picture." });
  await expect(a.painter.generate(req())).rejects.toThrow("This PC could not paint the picture.");
  expect(a.painter.takeNote()).toBeNull();
});

test("once Cloudflare's allowance is used up, automatic stops asking it for a while and paints here without counting", async () => {
  const opts = { source: "auto" as PictureSource, cloudError: "Today's free pictures are used up. They come back tomorrow." as string | undefined };
  const a = switching(opts);
  await a.painter.generate(req());
  expect(a.painter.takeNote()).toContain("painted on this PC instead");
  expect(a.painter.metered()).toBe(false);
  await a.painter.generate(req());
  await a.painter.generate(req());
  // Cloudflare was asked once, not before every picture, and the players are told once.
  expect(a.calls).toEqual(["cloud", "local", "local", "local"]);
  expect(a.painter.takeNote()).toBeNull();
  // Choosing a source again clears the pause.
  opts.cloudError = undefined;
  a.painter.setSource("auto");
  expect(String(await a.painter.generate(req()))).toBe("CLOUD");
  expect(a.painter.metered()).toBe(true);
});

test("a passing failure of Cloudflare does not pause it", async () => {
  const opts = { source: "auto" as PictureSource, cloudError: "The picture service could not be reached." as string | undefined };
  const a = switching(opts);
  await a.painter.generate(req());
  opts.cloudError = undefined;
  expect(String(await a.painter.generate(req()))).toBe("CLOUD");
});

test("what is available, what counts against the allowance, and changing the choice", () => {
  const a = switching({ source: "auto" });
  expect(a.painter.available).toBe(true);
  expect(a.painter.info()).toEqual({ source: "auto", cloudflare: true, local: true });
  expect(a.painter.metered()).toBe(true);
  a.painter.setSource("local");
  expect(a.painter.info().source).toBe("local");
  expect(a.painter.metered()).toBe(false);
  expect(a.saved).toEqual(["local"]);
  a.painter.setSource("nonsense" as PictureSource);
  expect(a.painter.info().source).toBe("local");
  expect(switching({ source: "auto", cloudKey: false }).painter.metered()).toBe(false);
  expect(switching({ source: "auto", cloudKey: false, localInstalled: false }).painter.available).toBe(false);
});
