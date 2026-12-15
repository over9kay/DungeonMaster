import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { WORLD_FILE } from "./saga/worldFile.ts";
import express from "express";
import { WebSocket } from "ws";
import type { ServerMsg } from "../shared/protocol.ts";
import { sweepUnfinishedImports } from "./saga/sagaTransfer.ts";
import os from "node:os";
import { LOCAL_PICTURES_DIR, LOCAL_PICTURES_PORT, PORT, PROGRAM, SKILLS_DIR, SPEECH_DIR, SPEECH_PORT, VERSION, loadSettings, saveSettings, type Settings } from "./config.ts";
import { placesOf, resolvePaths } from "./paths.ts";
import { LocalPainter } from "./pictures/localPainter.ts";
import { SwitchingPainter } from "./pictures/switchingPainter.ts";
import { CodexPainter } from "./pictures/codexPainter.ts";
import { codexLoginStatus } from "./pictures/codexRun.ts";
import { VoiceRouter } from "./voice/voices.ts";
import { AzureVoice, readAzureKey } from "./voice/azureVoice.ts";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { GmModels, fetchAccount, fetchModels } from "./gm/models.ts";
import { Accounts, checkChatgpt, checkClaude } from "./accounts.ts";
import { SpeechService } from "./voice/speechService.ts";
import { CloudflarePainter, readKey } from "./pictures/cloudflare.ts";
import { GmSession } from "./gm/gm.ts";
import { AgyGmSession } from "./gm/agyGm.ts";
import { agyStatus, findAgy, openAgySignIn } from "./gm/agy.ts";
import { providerOf } from "./gm/gmProvider.ts";
import { findGmSkill } from "./gm/skill.ts";
import { isLocalHost } from "./origin.ts";
import { acquireInstance, instancePipe, listenOnPort } from "./instance.ts";
import { Table } from "./table.ts";
import { locateAddon } from "./addons/locate.ts";
import { hasNvidia, installAddon } from "./addons/install.ts";
import { AddonManager } from "./addons/manager.ts";
import { downloadFile, runQuietly } from "./addons/run.ts";
import { RULEBOOKS_FOLDER, readConfig, readConfigStatus, rulebooksPlace, type AppPaths } from "./paths.ts";
import { EVENING_FIRST, Rulebooks } from "./rulebooks/rulebooks.ts";
import { Welcome, startupFolderPlan, welcomeStart } from "./saga/welcome.ts";
import { ClaudeSignIn, claudeAuthStatus, claudeExe } from "./gm/claudeSignIn.ts";
import { SHUTDOWN_LIMIT_MS, backupFolderFor, lastBackupTime, makeBackup, type BackupResult } from "./saga/backup.ts";
import { apiRouter } from "./routes/api.ts";
import { addPageRoutes } from "./routes/pages.ts";
import { attachSockets } from "./routes/socket.ts";

export interface StartOptions {
  /** Called when Quit is pressed in the window, after the evening is saved and the windows said goodbye. */
  onQuit: () => void;
  /** Opens a folder dialog (the window only). Without it, the welcome asks for a typed path. */
  pickFolder?: (start: string) => Promise<string | null>;
  /** The PC's Documents folder (the window knows it, also when OneDrive moved it). */
  documentsDir?: string;
  /** Puts text on the clipboard (the window only). Without it, "Copy log" points to the black window. */
  copyText?: (text: string) => void;
}

export interface RunningTable {
  url: string;
  paths: AppPaths;
  /** Saves the evening, stops speech and pictures on this PC, closes the server and frees the lock. */
  shutdown: () => Promise<void>;
}

/** Thrown when another Table is already running on this PC. */
export class AlreadyRunning extends Error {}

/** Starts the Table: the server, its helpers and the GM. Used by the browser launcher and by the window. */
export async function startTable(opts: StartOptions): Promise<RunningTable> {

  // The GM runs on the Claude login of this PC, never on a paid API key.
  delete process.env.ANTHROPIC_API_KEY;

  // The SDK warns that our tool list auto-approves before its permission callback; the pre-tool
  // hook in permissions.ts is the real gate, so that one warning is noise in the launcher window.
  process.removeAllListeners("warning");
  process.on("warning", (w) => {
    if ((w as NodeJS.ErrnoException).code !== "CLAUDE_SDK_CAN_USE_TOOL_SHADOWED") console.warn(`${w.name}: ${w.message}`);
  });

  // Where the program, the Table's own data and the campaigns are (see paths.ts).
  const paths = resolvePaths({ program: PROGRAM, env: process.env, home: os.homedir() });
  // Two Tables at once would write the same campaign files.
  const releaseLock = await acquireInstance(instancePipe(paths.appData));
  if (!releaseLock) throw new AlreadyRunning("The Table is already running on this PC.");
  // A new PC (or a campaigns folder that cannot be found) gets the welcome first; see welcome.ts.
  const configStatus = readConfigStatus(paths.configFile);
  const start = welcomeStart({
    config: readConfig(paths.configFile),
    status: configStatus,
    env: process.env,
    exists: fs.existsSync,
    home: os.homedir(),
    program: PROGRAM,
    appData: paths.appData,
  });
  const plan = startupFolderPlan(start);
  console.log(`Campaigns: ${paths.campaigns}${start ? ` (welcome: ${start.repair ? "the folder cannot be found" : start.step})` : ""}`);
  // The GM's working folder is where Claude files its memory of each evening; the sagas may lie in a folder inside it.
  if (paths.workFolder !== paths.campaigns) console.log(`The GM works in: ${paths.workFolder}`);
  if (paths.rulebooks) console.log(`Rulebooks: ${paths.rulebooks}`);
  console.log(`The Table's own data: ${paths.appData}`);
  if (plan.mkdir) {
    try {
      fs.mkdirSync(paths.workFolder, { recursive: true });
    } catch (e) {
      console.error("Could not make the campaigns folder:", e);
    }
  }
  // A saga import cut off by a crash leaves a hidden folder; it is cleared at every start.
  if (!start) sweepUnfinishedImports(paths.campaigns);
  const save = (change: Partial<Settings>) => saveSettings(change, paths.settingsFile);

  // Backups: config.json's backupFolder, otherwise Documents\Lemuria Table Backups (see backup.ts).
  // They hold every saga, so the GM may never look into them, even when the folder lies inside the campaigns folder.
  const backupFolder = backupFolderFor(readConfig(paths.configFile), opts.documentsDir ?? path.join(os.homedir(), "Documents"));
  // (Not when the backup folder holds the campaigns folder itself: that would shut the GM out of every saga.)
  const holdsCampaigns = (() => {
    const rel = path.win32.relative(path.win32.resolve(backupFolder).toLowerCase(), path.win32.resolve(paths.campaigns).toLowerCase());
    return rel === "" || (!rel.startsWith("..") && !path.win32.isAbsolute(rel));
  })();
  if (holdsCampaigns) console.error(`The backup folder ${backupFolder} holds the campaigns folder; choose another one in config.json.`);
  else paths.privateDirs.push(backupFolder);
  console.log(`Backups: ${backupFolder}`);
  const backupInfo = () => ({ folder: backupFolder, last: lastBackupTime(backupFolder)?.toISOString() ?? null });
  /** One backup at a time; a second ask while one runs gets that one's answer. */
  let backupRunning: Promise<BackupResult> | null = null;
  function runBackup(force: boolean, timeLimitMs?: number): Promise<BackupResult> {
    if (backupRunning) return backupRunning;
    const run = makeBackup({ folder: backupFolder, campaigns: paths.campaigns, workFolder: paths.workFolder, appData: paths.appData, program: PROGRAM, force, timeLimitMs })
      .catch((e): BackupResult => {
        console.error("The backup failed:", e);
        return { status: "failed", text: "The backup could not be made. The Table's log says why." };
      })
      .then((result) => {
        console.log(result.text);
        broadcast({ type: "backups", backups: backupInfo() });
        return result;
      })
      .finally(() => {
        backupRunning = null;
      });
    backupRunning = run;
    return run;
  }

  const settings = loadSettings(paths.settingsFile);
  // Pictures come from Cloudflare's free tier, from this PC's graphics card, or from Cloudflare
  // first and this PC when that fails. The choice is made in the window and remembered.
  // Speech and pictures on this PC: installed from the window into the add-ons folder, or made by hand the old way.
  const locate = (id: "speech" | "pictures") => locateAddon(id, { addons: paths.addons, program: PROGRAM });
  const localPainter = new LocalPainter({ dir: LOCAL_PICTURES_DIR, port: LOCAL_PICTURES_PORT, locate: () => locate("pictures") });
  const CLOUDFLARE_ENV = paths.cloudflareEnv;
  const AZURE_ENV = paths.azureEnv;
  const CODEX_BIN = path.join(PROGRAM, "node_modules", "@openai", "codex", "bin", "codex.js");
  const codexPainter = new CodexPainter({ bin: CODEX_BIN });
  const painter = new SwitchingPainter({
    source: settings.pictures,
    // The key file is read on every picture, so filling it in needs no restart.
    cloud: new CloudflarePainter({ key: () => readKey(CLOUDFLARE_ENV) }),
    local: localPainter,
    // The best pictures, slowly: OpenAI's Codex on this PC's ChatGPT sign-in.
    chat: codexPainter,
    onSource: (pictures) => save({ pictures }),
  });

  // Speech: a local Python service for listening and for the narrator's voices.
  const speech = new SpeechService({ dir: SPEECH_DIR, port: SPEECH_PORT, locate: () => locate("speech") });
  const azureVoice = new AzureVoice({ key: () => readAzureKey(AZURE_ENV), usageFile: paths.azureUsage });
  const voiceRouter = new VoiceRouter({
    chosen: settings.voices,
    onChange: (voices) => save({ voices }),
    piper: speech,
    // Natural-sounding voices from Microsoft Azure's free tier, offered once azure.env is filled in.
    online: azureVoice,
    onProblem: (text) => table.tell(text),
  });

  // Which model plays the GM, Claude's or Google's: chosen in the window, changeable while playing, remembered.
  const gmModels = new GmModels({ chosen: settings.model, onChange: (model) => save({ model }) });
  // Google plays through its Antigravity CLI when that is installed and signed in on this PC. It is looked for at the
  // start and each time the Accounts & keys page asks; the menu offers Google's models once it is ready.
  const checkGoogle = async () => {
    const found = await agyStatus(findAgy());
    if (gmModels.setGoogle(found)) table.announceModels();
    return { ...found.line, installed: found.installed };
  };

  // The "Accounts & keys" page: the two sign-ins, the two keys, and what runs on this PC.
  const accounts = new Accounts({
    cloudflareFile: CLOUDFLARE_ENV,
    azureFile: AZURE_ENV,
    claude: () => checkClaude(() => fetchAccount(query)),
    google: checkGoogle,
    chatgpt: () => checkChatgpt(codexPainter.installed, () => codexLoginStatus(CODEX_BIN)),
    azureUsage: () => azureVoice.usage(),
    thisPc: () => ({ pictures: localPainter.installed, speech: speech.status === "ready" || speech.status === "loading" }),
    onChange: async (service) => {
      if (service === "cloudflare") return table.announcePictures();
      await voiceRouter.refresh();
      table.announceVoices();
    },
  });

  // The rulebooks as text (see rulebooks.ts). The folder is looked for every time: the owner may make it while the Table runs.
  const rulebooks = new Rulebooks({
    rulesDir: () => rulebooksPlace(paths.workFolder),
    expected: () => path.join(paths.workFolder, RULEBOOKS_FOLDER),
    systemsDir: path.join(paths.skillBackup, "systems"),
    chosen: () => settings.books,
    // Kept in the settings file first: a choice that cannot be written is not made.
    save: (books) => {
      if (!save({ books })) return false;
      settings.books = books;
      return true;
    },
    // Reading a book takes a while: an evening that began meanwhile keeps the pages its Game Master was given.
    blocked: () => (table.playing ? EVENING_FIRST : null),
  });

  const sockets = new Set<WebSocket>();
  const table = new Table({
    ...(VERSION ? { version: VERSION } : {}),
    root: paths.campaigns,
    workFolder: paths.workFolder,
    books: (pack) => rulebooks.ready(pack),
    booksNotAtHand: (pack) => rulebooks.notAtHand(pack),
    undoDir: paths.undoHistory,
    deletedDir: paths.deletedCampaigns,
    privateDirs: paths.privateDirs,
    skillsDir: SKILLS_DIR,
    systemsDir: path.join(paths.skillBackup, "systems"),
    settings,
    // Google's models play through its Antigravity CLI; every other model is Claude's.
    makeGm: (opts) =>
      providerOf(opts.model) === "google"
        ? new AgyGmSession(opts, {
            bin: () => findAgy(),
            workBase: path.join(paths.appData, "google-gm"),
            onModels: (models) => {
              if (gmModels.setGoogleModels(models)) table.announceModels();
            },
          })
        : new GmSession(opts),
    painter,
    voices: voiceRouter,
    // The "Characters speak in their own voices" switch in the Voices panel.
    characterVoices: {
      on: () => settings.characterVoices,
      set: (on) => {
        settings.characterVoices = on;
        save({ characterVoices: on });
      },
    },
    models: gmModels,
    accounts,
    // The Table's own skill folder: the core for every game, or still the single Lemuria skill (then the installed one is preferred).
    gmSkill: () => findGmSkill(SKILLS_DIR, paths.skillBackup),
    quit: () => {
      console.log("Quit was pressed. Goodbye.");
      // A moment for the goodbye to reach the windows.
      setTimeout(() => opts.onQuit(), 400);
    },
    broadcast,
  });
  // A book whose PDF, or whose page count or page numbering in the pack, changed while the Table was closed is read again now.
  // (Here and not sooner: the rulebooks ask the table whether an evening is being played.)
  rulebooks.refresh().catch((err) => console.error("Could not look after the rulebooks:", err));
  function broadcast(msg: ServerMsg): void {
    const data = JSON.stringify(msg);
    for (const s of sockets) if (s.readyState === WebSocket.OPEN) s.send(data);
  }
  // Claude is asked which models this login offers; until it answers a built-in list is shown.
  const askModels = () =>
    void fetchModels(query)
      .then((list) => {
        gmModels.setList(list);
        table.announceModels();
      })
      .catch((e) => console.error("Could not ask Claude for its list of models:", e instanceof Error ? e.message : e));
  askModels();
  void checkGoogle()
    .then((g) => console.log(g.state === "ok" ? "Google's Antigravity CLI is signed in: Google can play the GM." : g.installed ? "Google's Antigravity CLI is installed but not ready." : "Google's Antigravity CLI is not installed."))
    .catch((e) => console.error("Could not look for Google's Antigravity CLI:", e instanceof Error ? e.message : e));

  // The welcome on a new PC: the campaigns folder, Claude, speech and pictures.
  const welcome = new Welcome({
    configFile: paths.configFile,
    home: os.homedir(),
    program: PROGRAM,
    appData: paths.appData,
    suggested: path.join(opts.documentsDir ?? path.join(os.homedir(), "Documents"), "Lemuria Table"),
    campaigns: paths.workFolder,
    start,
    pickFolder: opts.pickFolder,
    setRoot: (dir) => {
      // The folder chosen is the GM's working folder; the sagas are in its Campaigns folder when it has one.
      const { campaigns, rulebooks } = placesOf(dir);
      if (!table.setRoot(campaigns, dir)) return false;
      paths.workFolder = dir;
      paths.campaigns = campaigns;
      paths.rulebooks = rulebooks;
      console.log(`Campaigns: ${campaigns}`);
      return true;
    },
    broadcast,
    announceSnapshot: () => broadcast(table.snapshot()),
  });

  // Signing this PC in to Claude from the window (a sign-in page opens in the browser).
  const CLAUDE_EXE = claudeExe(PROGRAM);
  const signIn = new ClaudeSignIn({
    exe: CLAUDE_EXE,
    status: () => checkClaude(() => claudeAuthStatus(CLAUDE_EXE)),
    onChange: (info) => broadcast({ type: "signIn", signIn: info }),
    // Once signed in, the list of models this sign-in offers can be asked for.
    onSignedIn: () => {
      console.log("Claude is signed in.");
      askModels();
    },
  });
  void signIn.check();
  process.on("exit", () => signIn.stop());

  const app = express();
  // The port is known once the server listens; requests only arrive after that.
  let port = PORT;
  app.use((req, res, next) => {
    if (!isLocalHost(req.headers.host, port)) return void res.status(403).end();
    next();
  });
  // ---- speech: a local Python service, reached only through this server ----
  speech.on("status", (status, reason) => {
    console.log(status === "ready" ? "Speech is ready." : `Speech: ${reason}`);
    table.setSpeech({ status, reason });
    // Which voices exist is only known once the speech service answers.
    if (status === "ready") void refreshVoices(5);
  });
  /** Asks for the list of voices, and asks again a few times if it does not come. */
  async function refreshVoices(triesLeft: number): Promise<void> {
    await voiceRouter.refresh();
    table.announceVoices();
    if (voiceRouter.info().options.length === 0 && triesLeft > 1) setTimeout(() => void refreshVoices(triesLeft - 1), 5000).unref();
  }
  speech.start();

  // Installing and removing speech and pictures from the Accounts & keys page.
  const UV = path.join(PROGRAM, "tools", "uv.exe");
  const addons = new AddonManager({
    addons: paths.addons,
    nvidia: hasNvidia(),
    locate,
    install: (id, onStep) => installAddon(id, { uv: UV, addons: paths.addons, program: PROGRAM, run: runQuietly, download: downloadFile, onStep }),
    remove: (dir) => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }),
    onChange: (list) => broadcast({ type: "addons", addons: list }),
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
  table.setSpeech({ status: speech.status, reason: speech.reason });
  const stopSpeech = () => {
    speech.stop();
    localPainter.stop();
  };
  process.on("exit", stopSpeech);

  app.use("/api", apiRouter({ port: () => port, speech, voiceRouter, table, paths, welcome, broadcast }));
  addPageRoutes(app, { table, program: PROGRAM });

  const server = http.createServer(app);
  attachSockets(server, { sockets, port: () => port, paths, configStatus, welcome, signIn, table, addons, backupInfo, runBackup, rulebooks, broadcast, copyText: opts.copyText, googleSignIn: () => {
    const bin = findAgy();
    return bin !== null && openAgySignIn(bin);
  } });

  // Watch the active campaign's party.md so sheets and lane numbers stay live, and its world.md so the players
  // read it as the Game Master last wrote it.
  const watching = [
    { name: "party.md", file: "", stamp: 0, changed: () => table.onPartyFileChanged() },
    { name: WORLD_FILE, file: "", stamp: 0, changed: () => table.onWorldFileChanged() },
  ];
  const watcher = setInterval(() => {
    const dir = table.campaignDir;
    for (const w of watching) {
      if (!dir) {
        w.file = "";
        continue;
      }
      const file = path.join(dir, w.name);
      let stamp = 0;
      try {
        stamp = fs.statSync(file).mtimeMs;
      } catch {
        stamp = 0;
      }
      if (file !== w.file) {
        w.file = file;
        w.stamp = stamp;
        continue;
      }
      if (stamp !== w.stamp) {
        w.stamp = stamp;
        w.changed();
      }
    }
  }, 400);

  try {
    port = await listenOnPort(server, PORT);
  } catch (e) {
    stopSpeech();
    releaseLock();
    throw e;
  }
  const url = `http://localhost:${port}`;
  console.log(`The Table is running at ${url}`);

  let closed = false;
  return {
    url,
    paths,
    shutdown: async () => {
      if (closed) return;
      closed = true;
      // The evening is saved before anything ends.
      table.close();
      signIn.stop();
      clearInterval(watcher);
      stopSpeech();
      for (const s of sockets) s.terminate();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      // A backup, at most once an hour, after the evening is saved and before another Table may start.
      // It never holds the shutdown up for more than about 30 seconds, and a failed backup never stops it.
      if (!welcome.active) {
        try {
          const deadline = Date.now() + SHUTDOWN_LIMIT_MS;
          const wait = (ms: number) => new Promise<void>((r) => void setTimeout(r, Math.max(0, ms)).unref());
          // "Back up now" still running: that one is waited for (within the same limit).
          const alreadyRunning = backupRunning !== null;
          if (backupRunning) await Promise.race([backupRunning, wait(deadline - Date.now())]);
          // The Table quits at the deadline at the latest, even if a slow drive is still being written to.
          if (!backupRunning && Date.now() < deadline) await Promise.race([runBackup(false, deadline - Date.now()), wait(deadline - Date.now())]);
          // Said in the log, so a backup that never finished at closing is not mistaken for one that did.
          if (backupRunning) {
            console.error(
              alreadyRunning
                ? "The backup that was still running when the Table closed did not finish in time: no backup was saved. Let it finish before closing the Table next time."
                : "The backup at closing was not finished in time and was left behind. Press \"Back up now\" while the Table is open to make one.",
            );
          }
        } catch (e) {
          console.error("The backup at closing failed:", e);
        }
      }
      releaseLock();
    },
  };
}
