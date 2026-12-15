import express from "express";
import type { SpeechService } from "../voice/speechService.ts";
import type { Table } from "../table.ts";
import type { VoiceRouter } from "../voice/voices.ts";

export interface SpeechRouteDeps {
  speech: SpeechService;
  voiceRouter: VoiceRouter;
  table: Table;
}

/** The narrator's voice and listening: /api/speak and /api/transcribe. */
export function addSpeechRoutes(api: express.Router, deps: SpeechRouteDeps): void {
  const { speech, voiceRouter, table } = deps;
  api.post("/speak", express.json({ limit: "10kb" }), async (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 600) : "";
    const lang = req.body?.lang;
    if (!text || (lang !== "de" && lang !== "en")) return void res.status(400).json({ error: "bad request" });
    try {
      // "voice" is a character's own voice, or one the window plays before it is chosen.
      const wav = await voiceRouter.speak(text, lang, typeof req.body?.voice === "string" ? req.body.voice : undefined);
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
