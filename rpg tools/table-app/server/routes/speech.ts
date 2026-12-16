import express from "express";
import type { SpeechService } from "../voice/speechService.ts";
import type { Table } from "../table.ts";
import type { VoiceRouter } from "../voice/voices.ts";
import type { Said, SpokenCache } from "../voice/said.ts";

export interface SpeechRouteDeps {
  speech: SpeechService;
  voiceRouter: VoiceRouter;
  table: Table;
  /** What the voice said lately: all a guest's page may have spoken. */
  said: Said;
  /** Sentences made a moment ago, shared by every screen at the table. */
  spoken: SpokenCache;
}

/** The narrator's voice and listening: /api/speak and /api/transcribe. */
export function addSpeechRoutes(api: express.Router, deps: SpeechRouteDeps): void {
  const { speech, voiceRouter, table, said, spoken } = deps;
  api.post("/speak", express.json({ limit: "10kb" }), async (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 600) : "";
    const lang = req.body?.lang;
    if (!text || (lang !== "de" && lang !== "en")) return void res.status(400).json({ error: "bad request" });
    // "voice" is a character's own voice, or one the window plays before it is chosen.
    const voice = typeof req.body?.voice === "string" ? req.body.voice : undefined;
    // A guest hears what the Game Master's voice said, as it was said: the voice is the host's, and so is its plan.
    if (res.locals.guest && !said.allows(text, lang, voice)) return void res.status(403).json({ error: "not said" });
    try {
      const wav = await spoken.get(text, lang, voice, () => voiceRouter.speak(text, lang, voice));
      res.type("audio/wav").send(Buffer.from(wav));
    } catch {
      res.status(503).json({ error: speech.reason || "Speech is not available right now." });
    }
  });
  api.post("/transcribe", express.raw({ type: () => true, limit: "5mb" }), async (req, res) => {
    const body = req.body;
    if (!Buffer.isBuffer(body) || body.length === 0) return void res.status(400).json({ error: "bad request" });
    try {
      const result = await speech.transcribe(body, String(req.headers["content-type"] ?? "audio/webm"), table.speechHints());
      res.json({ text: result.text });
    } catch {
      res.status(503).json({ error: speech.reason || "Speech is not available right now." });
    }
  });
}
