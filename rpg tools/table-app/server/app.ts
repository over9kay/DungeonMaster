import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";
import type { ClientMsg, ServerMsg } from "../shared/protocol.ts";
import { listCampaigns } from "./campaigns.ts";
import { exportSaga, importSaga, sweepUnfinishedImports } from "./sagaTransfer.ts";
import { ZipError } from "./sagaZip.ts";
import os from "node:os";
import { LOCAL_PICTURES_DIR, LOCAL_PICTURES_PORT, PORT, PROGRAM, SKILLS_DIR, SPEECH_DIR, SPEECH_PORT, loadSettings, saveSettings, type Settings } from "./config.ts";
import { resolvePaths } from "./paths.ts";
import { LocalPainter, SwitchingPainter } from "./pictures/localPainter.ts";
import { CodexPainter } from "./pictures/codexPainter.ts";
import { VoiceRouter } from "./voices.ts";
import { AzureVoice, readAzureKey } from "./azureVoice.ts";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { GmModels, fetchAccount, fetchModels } from "./models.ts";
import { Accounts, checkChatgpt, checkClaude } from "./accounts.ts";
import { SpeechService } from "./speechService.ts";
import { CloudflarePainter, readKey } from "./pictures/cloudflare.ts";
import { resolvePicture } from "./pictures/files.ts";
import { GmSession } from "./gm.ts";
import { findGmSkill } from "./skill.ts";
import { isLocalHost, isLocalOrigin } from "./origin.ts";
import { acquireInstance, instancePipe, listenOnPort } from "./instance.ts";
import { Table } from "./table.ts";
import { locateAddon } from "./addons/locate.ts";
import { hasNvidia, installAddon } from "./addons/install.ts";
import { AddonManager } from "./addons/manager.ts";
import { downloadFile, runQuietly } from "./addons/run.ts";
import { readConfig, readConfigStatus, type AppPaths } from "./paths.ts";
import { Welcome, damagedConfigNotice, startupFolderPlan, welcomeStart } from "./welcome.ts";
import { ClaudeSignIn, claudeAuthStatus, claudeExe } from "./claudeSignIn.ts";
import { copyLog } from "./logTail.ts";
import { SHUTDOWN_LIMIT_MS, backupFolderFor, lastBackupTime, makeBackup, type BackupResult } from "./backup.ts";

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
  console.log(`The Table's own data: ${paths.appData}`);
  if (plan.mkdir) {
    try {
      fs.mkdirSync(paths.campaigns, { recursive: true });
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
    const run = makeBackup({ folder: backupFolder, campaigns: paths.campaigns, appData: paths.appData, program: PROGRAM, force, timeLimitMs })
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

  // Which Claude model plays the GM: chosen in the window, changeable while playing, remembered.
  const gmModels = new GmModels({ chosen: settings.model, onChange: (model) => save({ model }) });

  /** What "codex login status" prints. The sign-in file itself is never read. */
  function codexLoginStatus(): Promise<string> {
    return new Promise((resolve, reject) => {
      let out = "";
      // In the window, process.execPath is the window program; ELECTRON_RUN_AS_NODE makes it plain Node.
      const child = spawn(process.execPath, [CODEX_BIN, "login", "status"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } });
      const keep = (chunk: Buffer) => {
        if (out.length < 4000) out += chunk.toString("utf8");
      };
      child.stdout.on("data", keep);
      child.stderr.on("data", keep);
      const timer = setTimeout(() => child.kill(), 15_000);
      child.once("error", (e) => (clearTimeout(timer), reject(e)));
      child.once("exit", () => (clearTimeout(timer), resolve(out)));
    });
  }

  // The "Accounts & keys" page: the two sign-ins, the two keys, and what runs on this PC.
  const accounts = new Accounts({
    cloudflareFile: CLOUDFLARE_ENV,
    azureFile: AZURE_ENV,
    claude: () => checkClaude(() => fetchAccount(query)),
    chatgpt: () => checkChatgpt(codexPainter.installed, codexLoginStatus),
    azureUsage: () => azureVoice.usage(),
    thisPc: () => ({ pictures: localPainter.installed, speech: speech.status === "ready" || speech.status === "loading" }),
    onChange: async (service) => {
      if (service === "cloudflare") return table.announcePictures();
      await voiceRouter.refresh();
      table.announceVoices();
    },
  });

  const sockets = new Set<WebSocket>();
  const table = new Table({
    root: paths.campaigns,
    undoDir: paths.undoHistory,
    deletedDir: paths.deletedCampaigns,
    privateDirs: paths.privateDirs,
    skillsDir: SKILLS_DIR,
    settings,
    makeGm: (opts) => new GmSession(opts),
    painter,
    voices: voiceRouter,
    models: gmModels,
    accounts,
    // The installed GM skill, or the Table's backup copy of it.
    gmSkill: () => findGmSkill(SKILLS_DIR, paths.skillBackup),
    quit: () => {
      console.log("Quit was pressed. Goodbye.");
      // A moment for the goodbye to reach the windows.
      setTimeout(() => opts.onQuit(), 400);
    },
    broadcast,
  });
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

  // The welcome on a new PC: the campaigns folder, Claude, speech and pictures.
  const welcome = new Welcome({
    configFile: paths.configFile,
    home: os.homedir(),
    program: PROGRAM,
    appData: paths.appData,
    suggested: path.join(opts.documentsDir ?? path.join(os.homedir(), "Documents"), "Lemuria Table"),
    campaigns: paths.campaigns,
    start,
    pickFolder: opts.pickFolder,
    setRoot: (dir) => {
      if (!table.setRoot(dir)) return false;
      paths.campaigns = dir;
      console.log(`Campaigns: ${dir}`);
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

  const api = express.Router();
  api.use((req, res, next) => {
    // Only the Table's own page may use speech.
    if (!isLocalOrigin(req.headers.origin, port)) return void res.status(403).json({ error: "local only" });
    next();
  });
  api.post("/speak", express.json({ limit: "10kb" }), async (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 600) : "";
    const lang = req.body?.lang;
    if (!text || (lang !== "de" && lang !== "en")) return void res.status(400).json({ error: "bad request" });
    try {
      // "voice" lets the window play one sentence with a voice before it is chosen.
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
  // A saga as one file, to carry to another PC (and to bring one in).
  api.post("/export-saga", express.json({ limit: "10kb" }), (req, res) => {
    // Until the welcome has settled the campaigns folder, there is no saga to pack.
    if (welcome.active) return void res.status(409).json({ error: "Finish the welcome first." });
    const folder = req.body?.folder;
    const root = paths.campaigns;
    if (typeof folder !== "string" || !listCampaigns(root).some((c) => c.folder === folder)) {
      return void res.status(404).json({ error: "That saga was not found." });
    }
    try {
      const { fileName, data } = exportSaga(root, folder);
      console.log(`Saga "${folder}" was packed into one file (${Math.round(data.length / 1024)} KB).`);
      // encodeURIComponent leaves '()*! as they are; in a file name header they must be encoded too.
      const encoded = encodeURIComponent(fileName).replace(/['()*!]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
      res.set({ "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename*=UTF-8''${encoded}` }).send(data);
    } catch (err) {
      console.error("Could not pack the saga:", err);
      res.status(500).json({ error: err instanceof ZipError ? err.message : "The saga could not be packed into a file." });
    }
  });
  api.post("/import-saga", express.raw({ type: () => true, limit: "1gb" }), (req, res) => {
    const mode = req.query.mode;
    const body = req.body;
    if (mode !== "ask" && mode !== "replace" && mode !== "keepBoth") return void res.status(400).json({ error: "bad request" });
    // A saga must never land in a folder the welcome has not settled yet.
    if (welcome.active) return void res.json({ status: "refused", reason: "Finish the welcome first, then bring the saga in." });
    if (!Buffer.isBuffer(body) || body.length === 0) {
      return void res.json({ status: "refused", reason: "This file is empty, so it is not a saga. Copy it onto the USB stick again." });
    }
    try {
      const result = importSaga({
        root: paths.campaigns,
        deletedDir: paths.deletedCampaigns,
        data: body,
        mode,
        playing: table.campaignDir ? path.basename(table.campaignDir) : null,
      });
      if (result.status === "done") {
        console.log(`A saga was brought in from a file as "${result.folder}"${result.replaced ? " (the old one is in deleted campaigns)" : ""}.`);
        // The undo copies belonged to the saga that was replaced, as when a saga is deleted.
        if (result.replaced) fs.rmSync(path.join(paths.undoHistory, result.replaced), { recursive: true, force: true });
        broadcast(table.snapshot());
      } else if (result.status === "exists") {
        console.log(`A saga file was not brought in yet: "${result.saga}" is already here.`);
      } else {
        console.log(`A saga file was not brought in: ${result.reason}`);
      }
      res.json(result);
    } catch (err) {
      console.error("Could not bring in the saga:", err);
      res.status(500).json({ error: "The saga could not be imported." });
    }
  });
  // A saga file over the limit is answered in plain words, not with the web server's own error page.
  api.use((err: { type?: string; status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.type === "entity.too.large" || err?.status === 413) return void res.status(413).json({ error: "This saga file is too big to open (over 1 GB)." });
    next(err);
  });
  app.use("/api", api);

  // Pictures of the running campaign only, and only picture files.
  app.get(/^\/pictures(\/.*)$/, (req, res) => {
    const dir = table.campaignDir;
    const file = dir ? resolvePicture(dir, req.path.slice("/pictures".length)) : null;
    if (!file || !fs.existsSync(file)) return void res.status(404).end();
    // Maps are SVG. They are only ever shown as pictures; the sandbox makes sure one opened by
    // itself in a tab could not run anything either.
    res.set({ "Cache-Control": "private, max-age=3600", "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'", "X-Content-Type-Options": "nosniff" }).sendFile(file);
  });

  const dist = path.join(PROGRAM, "dist");
  app.use(express.static(dist));
  app.get("/", (_req, res) => {
    res.status(404).type("text/plain").send("The window has not been built yet. Run: npm run build");
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    const ok = req.url === "/ws" && isLocalHost(req.headers.host, port) && isLocalOrigin(req.headers.origin, port);
    if (!ok) return void socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  // Messages are handled one at a time so two quick clicks cannot overlap.
  let queue: Promise<void> = Promise.resolve();
  wss.on("connection", (ws) => {
    sockets.add(ws);
    // The welcome comes first, so the start page never flashes before it.
    ws.send(JSON.stringify({ type: "welcome", welcome: welcome.info() } satisfies ServerMsg));
    ws.send(JSON.stringify({ type: "signIn", signIn: signIn.info() } satisfies ServerMsg));
    ws.send(JSON.stringify(table.snapshot()));
    // A config.json that cannot be read: the Table plays from where it would look anyway, and says so.
    if (configStatus === "damaged") {
      ws.send(JSON.stringify({ type: "notice", item: { kind: "notice", id: `damaged-${Date.now()}`, level: "error", text: damagedConfigNotice(paths.campaigns) } } satisfies ServerMsg));
    }
    ws.send(JSON.stringify({ type: "addons", addons: addons.info() } satisfies ServerMsg));
    ws.send(JSON.stringify({ type: "backups", backups: backupInfo() } satisfies ServerMsg));
    ws.on("close", () => sockets.delete(ws));
    ws.on("message", (data) => {
      let msg: ClientMsg;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== "string") return;
      // Installing takes many minutes and never blocks the table.
      if (msg.type === "installAddon") return void addons.install(msg.id);
      if (msg.type === "removeAddon") {
        if (!addons.remove(msg.id)) table.tell("That cannot be removed here right now.");
        return;
      }
      if (msg.type === "getAccounts") broadcast({ type: "addons", addons: addons.info() });
      if (msg.type === "welcomeFolder" || msg.type === "welcomeStep") return void welcome.handle(msg);
      if (msg.type === "claudeSignIn") {
        if (msg.action === "check") void signIn.check();
        else if (msg.action === "start") signIn.start();
        else if (msg.action === "cancel") signIn.cancel();
        else if (msg.action === "code") signIn.sendCode(msg.code);
        return;
      }
      // The log stays on this PC; this button is the only way it leaves, by the player's own paste.
      // The answer goes only to the window that asked, and is shown in the Accounts page where the button is.
      if (msg.type === "copyLog") return void ws.send(JSON.stringify({ type: "logCopied", text: copyLog(path.join(paths.appData, "logs", "table.log"), opts.copyText) } satisfies ServerMsg));
      // "Back up now": answered to this window only, like Copy log. Not before the campaigns folder is settled.
      if (msg.type === "backupNow") {
        const answer = (text: string) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: "backupDone", text } satisfies ServerMsg));
        if (welcome.active) return void answer("Finish the welcome first, then make a backup.");
        return void runBackup(true).then((r) => answer(r.text));
      }
      // No saga starts before the campaigns folder is settled.
      if (msg.type === "startEvening" && welcome.active) return void table.tell("Finish the welcome first.");
      // A reply can take minutes; sending a round must not block later messages such as "stop".
      if (msg.type === "sendRound" || msg.type === "startEvening" || msg.type === "getAccounts" || msg.type === "saveKey" || msg.type === "removeKey") {
        void table.handle(msg).catch((e) => console.error("table error:", e));
      } else {
        queue = queue.then(() => table.handle(msg)).catch((e) => console.error("table error:", e));
      }
    });
  });

  // Watch the active campaign's party.md so sheets and lane numbers stay live.
  let watched = "";
  let lastStamp = 0;
  const watcher = setInterval(() => {
    const dir = table.campaignDir;
    if (!dir) return void (watched = "");
    const file = path.join(dir, "party.md");
    let stamp = 0;
    try {
      stamp = fs.statSync(file).mtimeMs;
    } catch {
      stamp = 0;
    }
    if (file !== watched) {
      watched = file;
      lastStamp = stamp;
      return;
    }
    if (stamp !== lastStamp) {
      lastStamp = stamp;
      table.onPartyFileChanged();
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
  console.log(`The Lemuria Table is running at ${url}`);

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
          if (backupRunning) await Promise.race([backupRunning, wait(deadline - Date.now())]);
          // The Table quits at the deadline at the latest, even if a slow drive is still being written to.
          if (!backupRunning && Date.now() < deadline) await Promise.race([runBackup(false, deadline - Date.now()), wait(deadline - Date.now())]);
        } catch (e) {
          console.error("The backup at closing failed:", e);
        }
      }
      releaseLock();
    },
  };
}
