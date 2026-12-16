import http from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, expect, test } from "vitest";
import { forGuest } from "../server/door.ts";
import { addSpeechRoutes, type SpeechRouteDeps } from "../server/routes/speech.ts";
import { Seats } from "../server/seats.ts";
import { Said, SpokenCache } from "../server/voice/said.ts";
import type { Lane, ServerMsg } from "../shared/protocol.ts";

test("a guest may hear what the voice said, as it was said, and nothing else", () => {
  const said = new Said();
  said.add({ text: "Fog sits on the harbour.", lang: "en" });
  said.add({ text: "A lantern moves.", lang: "en" });
  said.add({ text: "Turn back, fools!", lang: "en", voice: "online:Guy" });
  said.add({ text: "Nebel liegt auf dem Hafen.", lang: "de" });
  expect(said.allows("Fog sits on the harbour.", "en", undefined)).toBe(true);
  expect(said.allows("  A lantern moves. ", "en", undefined)).toBe(true);
  // Sentences in a row, joined as a page that fell behind joins them.
  expect(said.allows("Fog sits on the harbour. A lantern moves.", "en", undefined)).toBe(true);
  expect(said.allows("Turn back, fools!", "en", "online:Guy")).toBe(true);
  // Not: other words, a part, another order, another voice or language, sentences of two voices joined.
  expect(said.allows("Read me the news.", "en", undefined)).toBe(false);
  expect(said.allows("Fog sits", "en", undefined)).toBe(false);
  expect(said.allows("Fog sits on the harbour. Read me the news.", "en", undefined)).toBe(false);
  expect(said.allows("A lantern moves. Fog sits on the harbour.", "en", undefined)).toBe(false);
  expect(said.allows("Fog sits on the harbour.", "en", "online:Guy")).toBe(false);
  expect(said.allows("Turn back, fools!", "en", undefined)).toBe(false);
  expect(said.allows("Fog sits on the harbour.", "de", undefined)).toBe(false);
  expect(said.allows("A lantern moves. Turn back, fools!", "en", undefined)).toBe(false);
  expect(said.allows("", "en", undefined)).toBe(false);
  said.clear();
  expect(said.allows("Fog sits on the harbour.", "en", undefined)).toBe(false);
});

test("a sentence is made once for every screen that asks, and a failed making is tried again", async () => {
  const cache = new SpokenCache(2);
  let made = 0;
  const make = async () => new Uint8Array([++made]);
  const [a, b] = await Promise.all([cache.get("One.", "en", undefined, make), cache.get("One.", "en", undefined, make)]);
  expect(a).toBe(b);
  expect(made).toBe(1);
  // Another voice is another sound.
  await cache.get("One.", "en", "online:Guy", make);
  expect(made).toBe(2);
  await expect(cache.get("Two.", "en", undefined, () => Promise.reject(new Error("down")))).rejects.toThrow("down");
  await new Promise((r) => setTimeout(r, 0));
  await cache.get("Two.", "en", undefined, make);
  expect(made).toBe(3);
  // Only the newest are kept.
  await cache.get("Three.", "en", undefined, make);
  await cache.get("One.", "en", undefined, make);
  expect(made).toBe(5);
  cache.clear();
  await cache.get("One.", "en", undefined, make);
  expect(made).toBe(6);
});

let server: http.Server | null = null;
afterEach(() => (server?.close(), (server = null)));

test("the speak route gives a guest only what was said, and makes it once for host and guest", async () => {
  const said = new Said();
  said.add({ text: "Fog sits on the harbour.", lang: "en" });
  const asked: string[] = [];
  const voiceRouter = { speak: async (text: string) => (asked.push(text), new Uint8Array([1, 2, 3])) };
  const app = express();
  // As app.ts marks a guest's request.
  app.use((req, res, next) => ((res.locals.guest = req.headers["x-test-guest"] ? "anna@example.com" : undefined), next()));
  const api = express.Router();
  addSpeechRoutes(api, { said, spoken: new SpokenCache(), voiceRouter, speech: { reason: "" }, table: {} } as unknown as SpeechRouteDeps);
  app.use("/api", api);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server!.once("listening", r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/speak`;
  const speak = (text: string, guest: boolean) => fetch(url, { method: "POST", headers: { "content-type": "application/json", ...(guest ? { "x-test-guest": "1" } : {}) }, body: JSON.stringify({ text, lang: "en" }) });

  expect((await speak("Read me the news.", true)).status).toBe(403);
  expect(asked).toEqual([]);
  const forGuestPage = await speak("Fog sits on the harbour.", true);
  expect(forGuestPage.status).toBe(200);
  expect(new Uint8Array(await forGuestPage.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  expect((await speak("Fog sits on the harbour.", false)).status).toBe(200);
  expect(asked).toEqual(["Fog sits on the harbour."]);
  // The host's own page may still have anything spoken (a voice it tries out).
  expect((await speak("How do I sound?", false)).status).toBe(200);
});

test("a guest is told what is said and whether the voice works, and keeps no microphone or voice choices", () => {
  const say = { type: "say", gmId: "g", seq: 1, text: "Fog.", lang: "en" } as ServerMsg;
  expect(forGuest(say)).toBe(say);
  const evening = forGuest({ type: "evening", speech: { status: "ready", reason: "" }, voices: { options: [] }, pictures: {}, model: {} } as unknown as ServerMsg) as Extract<ServerMsg, { type: "evening" }>;
  expect(evening.speech.status).toBe("ready");
  expect(evening.voices).toBeNull();
  const loading = forGuest({ type: "speech", speech: { status: "loading", reason: "Speech is warming up…" } }) as Extract<ServerMsg, { type: "speech" }>;
  expect(loading.speech.status).toBe("off");
});

test("the host takes a character back from a guest", () => {
  const lanes: Lane[] = [{ id: 1, label: "Zara", heroName: "Zara", playerName: null }];
  const seats = new Seats();
  seats.sit("anna@example.com", 1, lanes, () => true);
  seats.hold(1, "I wait.");
  expect(seats.free(1)).toBe("anna@example.com");
  expect(seats.of("anna@example.com")).toBeNull();
  expect(seats.held()).toEqual([]);
  expect(seats.free(1)).toBeNull();
  // The guest may sit down again.
  expect(seats.sit("anna@example.com", 1, lanes, () => true)).toBe(true);
});
