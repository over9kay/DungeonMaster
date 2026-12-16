import fs from "node:fs";
import path from "node:path";
import type { ServerMsg } from "../../shared/protocol.ts";
import { hasNvidia, installAddon } from "../addons/install.ts";
import { locateAddon } from "../addons/locate.ts";
import { AddonManager } from "../addons/manager.ts";
import { downloadFile, runQuietly } from "../addons/run.ts";
import { LOCAL_PICTURES_DIR, LOCAL_PICTURES_PORT, PROGRAM, SPEECH_DIR, SPEECH_PORT, type Settings } from "../config.ts";
import type { AppPaths } from "../paths.ts";
import { CloudflarePainter, readKey } from "../pictures/cloudflare.ts";
import { findCodex } from "../gm/codex.ts";
import { CodexPainter } from "../pictures/codexPainter.ts";
import { LocalPainter } from "../pictures/localPainter.ts";
import { SwitchingPainter } from "../pictures/switchingPainter.ts";
import type { Table } from "../table.ts";
import { AzureVoice, readAzureKey } from "../voice/azureVoice.ts";
import { SpeechService } from "../voice/speechService.ts";
import { VoiceRouter } from "../voice/voices.ts";

/** OpenAI's Codex CLI, where the program brings it (a Setup leaves it out: there an installed Codex is looked for). */
export const CODEX_BIN = path.join(PROGRAM, "node_modules", "@openai", "codex", "bin", "codex.js");
/** The last answer to where Codex is, and when it was looked for. */
let codexFound: { at: number; bin: string | null } | null = null;
/**
 * Where Codex is on this PC now: the program's own copy first. The painters are asked about it often (each time a
 * window is told what can paint), and on a PC without Codex every look reads Windows' stored PATH, so that answer is
 * kept for half a minute; `fresh` looks again at once (the Accounts & keys page, a ChatGPT GM about to answer).
 */
export function codexBin(opts: { fresh?: boolean } = {}): string | null {
  const now = Date.now();
  if (opts.fresh || !codexFound || now - codexFound.at > 30_000) codexFound = { at: now, bin: findCodex({ bundled: CODEX_BIN }) };
  return codexFound.bin;
}

/**
 * The pictures and the voices. Pictures come from Cloudflare's free tier, from this PC's graphics card, or from
 * Cloudflare first and this PC when that fails. The choice is made in the window and remembered. Speech and pictures
 * on this PC: installed from the window into the add-ons folder, or made by hand the old way.
 */
export function speechAndPictures(deps: { settings: Settings; save: (change: Partial<Settings>) => boolean; paths: AppPaths; tell: (text: string) => void }) {
  const { settings, save, paths } = deps;
  const locate = (id: "speech" | "pictures") => locateAddon(id, { addons: paths.addons, program: PROGRAM });
  const localPainter = new LocalPainter({ dir: LOCAL_PICTURES_DIR, port: LOCAL_PICTURES_PORT, locate: () => locate("pictures") });
  const codexPainter = new CodexPainter({ bin: () => codexBin() });
  const painter = new SwitchingPainter({
    source: settings.pictures,
    // The key file is read on every picture, so filling it in needs no restart.
    cloud: new CloudflarePainter({ key: () => readKey(paths.cloudflareEnv) }),
    local: localPainter,
    // The best pictures, slowly: OpenAI's Codex on this PC's ChatGPT sign-in.
    chat: codexPainter,
    onSource: (pictures) => save({ pictures }),
  });

  // Speech: a local Python service for listening and for the narrator's voices.
  const speech = new SpeechService({ dir: SPEECH_DIR, port: SPEECH_PORT, locate: () => locate("speech") });
  const azureVoice = new AzureVoice({ key: () => readAzureKey(paths.azureEnv), usageFile: paths.azureUsage });
  const voiceRouter = new VoiceRouter({
    chosen: settings.voices,
    onChange: (voices) => save({ voices }),
    piper: speech,
    // Natural-sounding voices from Microsoft Azure's free tier, offered once azure.env is filled in.
    online: azureVoice,
    onProblem: (text) => deps.tell(text),
  });
  /** Speech and pictures on this PC end with the Table. */
  const stop = () => {
    speech.stop();
    localPainter.stop();
  };
  return { locate, localPainter, codexPainter, painter, speech, azureVoice, voiceRouter, stop };
}
export type SpeechAndPictures = ReturnType<typeof speechAndPictures>;

/** Speech starts once the Table is there to show how it is; which voices exist is only known once it answers. */
export function startSpeech({ speech, voiceRouter }: SpeechAndPictures, table: Table): void {
  speech.on("status", (status, reason) => {
    console.log(status === "ready" ? "Speech is ready." : `Speech: ${reason}`);
    table.setSpeech({ status, reason });
    if (status === "ready") void refreshVoices(5);
  });
  /** Asks for the list of voices, and asks again a few times if it does not come. */
  async function refreshVoices(triesLeft: number): Promise<void> {
    await voiceRouter.refresh();
    table.announceVoices();
    if (voiceRouter.info().options.length === 0 && triesLeft > 1) setTimeout(() => void refreshVoices(triesLeft - 1), 5000).unref();
  }
  speech.start();
}

/** Installing and removing speech and pictures from the Accounts & keys page. */
export function addonManager({ locate, speech, localPainter }: SpeechAndPictures, deps: { paths: AppPaths; table: Table; broadcast: (msg: ServerMsg) => void }): AddonManager {
  const { paths, table } = deps;
  const UV = path.join(PROGRAM, "tools", "uv.exe");
  return new AddonManager({
    addons: paths.addons,
    nvidia: hasNvidia(),
    locate,
    install: (id, onStep) => installAddon(id, { uv: UV, addons: paths.addons, program: PROGRAM, run: runQuietly, download: downloadFile, onStep }),
    remove: (dir) => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }),
    onChange: (list) => deps.broadcast({ type: "addons", addons: list }),
    onInstalled: (id) => {
      console.log(`${id === "speech" ? "Speech" : "Pictures on this PC"} installed.`);
      if (id === "speech") speech.start();
      else table.announcePictures();
    },
    // A helper that runs keeps its files open; it is stopped before its folder goes.
    onRemoved: (id) => {
      if (id === "speech") speech.stop();
      else localPainter.stop();
      if (id === "pictures") setTimeout(() => table.announcePictures(), 500);
    },
  });
}
