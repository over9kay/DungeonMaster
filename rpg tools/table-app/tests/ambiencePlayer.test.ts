import { afterEach, expect, test, vi } from "vitest";
import { AmbiencePlayer, type AmbienceDeps } from "../web/ambiencePlayer.ts";

// A stand-in for the browser's Web Audio: just enough to see what the player starts and stops.

class FakeParam {
  value = 0;
  calls: string[] = [];
  cancelAndHoldAtTime() {
    this.calls.push("hold");
  }
  cancelScheduledValues() {
    this.calls.push("cancel");
  }
  setValueAtTime(v: number) {
    this.value = v;
  }
  setTargetAtTime(v: number) {
    this.calls.push(`target ${v}`);
    this.value = v;
  }
  linearRampToValueAtTime(v: number) {
    this.value = v;
  }
}

class FakeNode {
  connected = 0;
  connect() {
    this.connected++;
  }
  disconnect() {
    this.connected = 0;
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  loop = false;
  started = false;
  stopAt: number | null = null;
  onended: (() => void) | null = null;
  start() {
    this.started = true;
  }
  stop(when = 0) {
    this.stopAt = when;
  }
}

class FakeContext {
  state: "suspended" | "running" | "closed" = "running";
  currentTime = 10;
  destination = new FakeNode();
  sources: FakeSource[] = [];
  gains: FakeGain[] = [];
  createGain() {
    const g = new FakeGain();
    this.gains.push(g);
    return g;
  }
  createBufferSource() {
    const s = new FakeSource();
    this.sources.push(s);
    return s;
  }
  resume = vi.fn(async () => {
    this.state = "running";
  });
  close = vi.fn(async () => {
    this.state = "closed";
  });
}

function setup(options: { state?: FakeContext["state"]; fail?: string[] } = {}) {
  const contexts: FakeContext[] = [];
  const pending = new Map<string, { resolve: () => void; reject: (e: unknown) => void }[]>();
  const loads: string[] = [];
  const listeners = new Map<string, EventListener>();
  const gestureTarget = {
    addEventListener: (type: string, fn: EventListener) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
  } as unknown as EventTarget;
  const deps: AmbienceDeps = {
    createContext: () => {
      const c = new FakeContext();
      if (options.state) c.state = options.state;
      contexts.push(c);
      return c as unknown as AudioContext;
    },
    load: (_ctx, url) => {
      loads.push(url);
      return new Promise((resolve, reject) => {
        const list = pending.get(url) ?? [];
        list.push({ resolve: () => resolve({ url } as unknown as AudioBuffer), reject });
        pending.set(url, list);
      });
    },
    gestureTarget,
  };
  /** Lets every waiting load finish (or fail, for the scenes named in `fail`). */
  const finishLoads = async () => {
    for (const [url, list] of pending) {
      for (const p of list) (options.fail?.some((f) => url.includes(f)) ? p.reject(new Error("bad file")) : p.resolve());
    }
    pending.clear();
    await new Promise((r) => setTimeout(r, 0));
  };
  return { player: new AmbiencePlayer(deps), contexts, loads, finishLoads, listeners };
}

/** Sources that are still playing: started and never told to stop. */
const playing = (c: FakeContext) => c.sources.filter((s) => s.started && s.stopAt === null);

afterEach(() => vi.restoreAllMocks());

test("no AudioContext while there is nothing to hear", () => {
  const { player, contexts } = setup();
  player.sync({ scene: null, gain: 0 });
  player.sync({ scene: "tavern", gain: 0 });
  expect(contexts).toHaveLength(0);
});

test("a scene loops through its own gain into the master", async () => {
  const { player, contexts, finishLoads, loads } = setup();
  player.sync({ scene: "tavern", gain: 0.5 });
  await finishLoads();
  const ctx = contexts[0];
  expect(loads).toEqual(["/ambience/tavern.ogg"]);
  expect(playing(ctx)).toHaveLength(1);
  expect(ctx.sources[0].loop).toBe(true);
  // The scene's own gain fades up to full; the master carries the volume.
  expect(ctx.gains[1].gain.value).toBe(1);
  expect(ctx.gains[0].gain.value).toBe(0.5);
});

test("a gain change only moves the master, it does not restart the sound", async () => {
  const { player, contexts, finishLoads } = setup();
  player.sync({ scene: "rain", gain: 1 });
  await finishLoads();
  player.sync({ scene: "rain", gain: 0.3 });
  const ctx = contexts[0];
  expect(ctx.sources).toHaveLength(1);
  expect(ctx.gains[0].gain.calls).toContain("target 0.3");
});

test("a scene change crossfades: the old sound stops after the fade", async () => {
  const { player, contexts, finishLoads } = setup();
  player.sync({ scene: "tavern", gain: 1 });
  await finishLoads();
  player.sync({ scene: "forest", gain: 1 });
  await finishLoads();
  const ctx = contexts[0];
  const [tavern, forest] = ctx.sources;
  expect(tavern.stopAt).toBeCloseTo(13.05);
  expect(forest.started).toBe(true);
  expect(playing(ctx)).toEqual([forest]);
  // When the old one has ended it leaves the graph.
  tavern.onended?.();
  expect(tavern.connected).toBe(0);
  expect(player.activeSources).toBe(1);
});

test("back to the first scene while the second is loading: one loop of it, at full scene gain", async () => {
  const { player, contexts, finishLoads } = setup();
  player.sync({ scene: "tavern", gain: 0.25 });
  await finishLoads();
  player.sync({ scene: "forest", gain: 0.25 });
  player.sync({ scene: "tavern", gain: 0.25 });
  await finishLoads();
  const ctx = contexts[0];
  const [oldTavern, newTavern] = ctx.sources;
  expect(ctx.sources).toHaveLength(2); // forest was never started
  expect(oldTavern.stopAt).toBeCloseTo(13.05);
  expect(playing(ctx)).toEqual([newTavern]);
  oldTavern.onended?.();
  expect(player.activeSources).toBe(1);
  expect(ctx.gains[0].gain.value).toBe(0.25);
  expect(ctx.gains.at(-1)!.gain.value).toBe(1);
});

test("rapid changes while loading start only the last scene", async () => {
  const { player, contexts, finishLoads } = setup();
  player.sync({ scene: "tavern", gain: 1 });
  player.sync({ scene: "forest", gain: 1 });
  player.sync({ scene: "storm", gain: 1 });
  await finishLoads();
  const ctx = contexts[0];
  expect(ctx.sources).toHaveLength(1);
  expect(playing(ctx)).toHaveLength(1);
});

test("rapid changes after loading leave no sound playing but the last", async () => {
  const { player, contexts, finishLoads } = setup();
  for (const scene of ["tavern", "forest", "storm", "tavern", "cave"] as const) {
    player.sync({ scene, gain: 1 });
    await finishLoads();
  }
  const ctx = contexts[0];
  expect(ctx.sources).toHaveLength(5);
  expect(playing(ctx)).toEqual([ctx.sources[4]]);
});

test("the same scene's file is loaded once", async () => {
  const { player, finishLoads, loads } = setup();
  player.sync({ scene: "tavern", gain: 1 });
  await finishLoads();
  player.sync({ scene: "forest", gain: 1 });
  await finishLoads();
  player.sync({ scene: "tavern", gain: 1 });
  await finishLoads();
  expect(loads).toEqual(["/ambience/tavern.ogg", "/ambience/forest.ogg"]);
});

test("a file that cannot be loaded means silence and a warning; other scenes still play", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { player, contexts, finishLoads } = setup({ fail: ["swamp"] });
  player.sync({ scene: "swamp", gain: 1 });
  await finishLoads();
  expect(warn).toHaveBeenCalled();
  expect(contexts[0].sources).toHaveLength(0);
  player.sync({ scene: "forest", gain: 1 });
  await finishLoads();
  expect(playing(contexts[0])).toHaveLength(1);
});

test("silence fades the scene out without touching the master", async () => {
  const { player, contexts, finishLoads } = setup();
  player.sync({ scene: "tavern", gain: 0.8 });
  await finishLoads();
  const ctx = contexts[0];
  const masterCalls = ctx.gains[0].gain.calls.length;
  player.sync({ scene: null, gain: 0 });
  expect(ctx.sources[0].stopAt).toBeCloseTo(13.05);
  expect(ctx.gains[1].gain.value).toBe(0);
  expect(ctx.gains[0].gain.calls).toHaveLength(masterCalls);
  expect(ctx.gains[0].gain.value).toBe(0.8);
});

test("silence while a scene is loading means it never starts", async () => {
  const { player, contexts, finishLoads } = setup();
  player.sync({ scene: "tavern", gain: 1 });
  player.sync({ scene: null, gain: 0 });
  await finishLoads();
  expect(contexts[0].sources).toHaveLength(0);
});

test("a sleeping AudioContext is woken by the first click or key, then the listeners go", async () => {
  const { player, contexts, listeners } = setup({ state: "suspended" });
  player.sync({ scene: "tavern", gain: 1 });
  expect([...listeners.keys()].sort()).toEqual(["keydown", "pointerdown"]);
  listeners.get("pointerdown")!(new Event("pointerdown"));
  await new Promise((r) => setTimeout(r, 0));
  expect(contexts[0].resume).toHaveBeenCalled();
  expect(listeners.size).toBe(0);
});

test("no Web Audio at all: a warning, no crash, and no second try", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const create = vi.fn(() => {
    throw new Error("none");
  });
  const player = new AmbiencePlayer({ createContext: create, gestureTarget: null });
  player.sync({ scene: "tavern", gain: 1 });
  player.sync({ scene: "forest", gain: 1 });
  expect(create).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenCalledTimes(1);
});

test("dispose stops everything and closes the context", async () => {
  const { player, contexts, finishLoads } = setup();
  player.sync({ scene: "tavern", gain: 1 });
  await finishLoads();
  player.sync({ scene: "forest", gain: 1 });
  await finishLoads();
  player.dispose();
  const ctx = contexts[0];
  expect(ctx.sources.every((s) => s.stopAt !== null && s.connected === 0)).toBe(true);
  expect(ctx.close).toHaveBeenCalled();
  expect(player.activeSources).toBe(0);
  player.sync({ scene: "cave", gain: 1 });
  expect(ctx.sources).toHaveLength(2);
});
