import http from "node:http";
import os from "node:os";
import path from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import express from "express";
import { WebSocket } from "ws";
import type { ServerMsg } from "../shared/protocol.ts";
import { Accounts, checkClaude } from "./accounts.ts";
import { PORT, PROGRAM, SKILLS_DIR, VERSION, loadSettings, saveSettings, type Settings } from "./config.ts";
import { ClaudeSignIn, claudeAuthStatus, claudeExe } from "./gm/claudeSignIn.ts";
import { fetchAccount } from "./gm/models.ts";
import { findGmSkill } from "./gm/skill.ts";
import { listenOnPort } from "./instance.ts";
import { isLocalHost } from "./origin.ts";
import { RULEBOOKS_FOLDER, placesOf, rulebooksPlace, type AppPaths } from "./paths.ts";
import { apiRouter } from "./routes/api.ts";
import { addPageRoutes } from "./routes/pages.ts";
import { attachSockets } from "./routes/socket.ts";
import { EVENING_FIRST, Rulebooks } from "./rulebooks/rulebooks.ts";
import { Welcome } from "./saga/welcome.ts";
import { tableBackups } from "./startup/backups.ts";
import { openFolders } from "./startup/folders.ts";
import { gmChoice } from "./startup/gmChoice.ts";
import { addonManager, codexBin, speechAndPictures, startSpeech } from "./startup/speechAndPictures.ts";
import { watchCampaignFiles } from "./startup/watchFiles.ts";
import { Table } from "./table.ts";

export { AlreadyRunning } from "./instance.ts";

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

/** Starts the Table: the server, its helpers and the GM. Used by the browser launcher and by the window. Its parts are in startup\. */
export async function startTable(opts: StartOptions): Promise<RunningTable> {
  // The GM runs on the Claude login of this PC, never on a paid API key.
  delete process.env.ANTHROPIC_API_KEY;

  // The SDK warns that our tool list auto-approves before its permission callback; the pre-tool
  // hook in permissions.ts is the real gate, so that one warning is noise in the launcher window.
  process.removeAllListeners("warning");
  process.on("warning", (w) => {
    if ((w as NodeJS.ErrnoException).code !== "CLAUDE_SDK_CAN_USE_TOOL_SHADOWED") console.warn(`${w.name}: ${w.message}`);
  });

  // Where everything is, and the lock that keeps a second Table out (startup\folders.ts).
  const { paths, releaseLock, configStatus, start } = await openFolders();
  const save = (change: Partial<Settings>) => saveSettings(change, paths.settingsFile);
  const backups = tableBackups({ paths, documentsDir: opts.documentsDir, broadcast });

  const settings = loadSettings(paths.settingsFile);
  // Pictures and voices, and what of them runs on this PC (startup\speechAndPictures.ts).
  const helpers = speechAndPictures({ settings, save, paths, tell: (text) => table.tell(text) });
  const { localPainter, painter, speech, azureVoice, voiceRouter } = helpers;

  // Which AI plays the GM (startup\gmChoice.ts).
  const gm = gmChoice({ settings, save, appData: paths.appData, announceModels: () => table.announceModels(), codexBin: () => codexBin({ fresh: true }) });

  // The "Accounts & keys" page: the sign-ins (Claude, Google, ChatGPT), the two keys, and what runs on this PC.
  const accounts = new Accounts({
    cloudflareFile: paths.cloudflareEnv,
    azureFile: paths.azureEnv,
    claude: () => checkClaude(() => fetchAccount(query)),
    google: gm.checkGoogle,
    chatgpt: gm.checkChatgpt,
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
    // Which AI plays (startup\gmChoice.ts).
    makeGm: gm.makeGm,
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
    models: gm.models,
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
  gm.askClaudeModels();
  gm.lookForGoogle();
  gm.lookForChatgpt();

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
      gm.askClaudeModels();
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
  startSpeech(helpers, table);
  const addons = addonManager(helpers, { paths, table, broadcast });
  table.setSpeech({ status: speech.status, reason: speech.reason });
  process.on("exit", helpers.stop);

  app.use("/api", apiRouter({ port: () => port, speech, voiceRouter, table, paths, welcome, broadcast }));
  addPageRoutes(app, { table, program: PROGRAM });

  // A window for signing in to Google or ChatGPT, or for installing their programs: once it has closed (or could not be opened), every
  // window's Accounts & keys page shows what changed, without "Check again".
  const recheckAccounts = () =>
    void accounts
      .info()
      .then((info) => broadcast({ type: "accounts", accounts: info }))
      .catch((e) => console.error("Could not check the accounts again:", e instanceof Error ? e.message : e));
  const thenRecheck = (open: (onClosed: () => void) => boolean) => () => {
    const opened = open(recheckAccounts);
    if (!opened) recheckAccounts();
    return opened;
  };

  const server = http.createServer(app);
  attachSockets(server, {
    sockets,
    port: () => port,
    paths,
    configStatus,
    welcome,
    signIn,
    table,
    addons,
    backupInfo: backups.info,
    runBackup: backups.run,
    rulebooks,
    broadcast,
    copyText: opts.copyText,
    googleSignIn: thenRecheck(gm.openGoogleSignIn),
    googleInstall: thenRecheck(gm.installGoogle),
    chatgptSignIn: thenRecheck(gm.openChatgptSignIn),
    chatgptInstall: thenRecheck(gm.installChatgpt),
  });

  const stopWatching = watchCampaignFiles(table);

  try {
    port = await listenOnPort(server, PORT);
  } catch (e) {
    helpers.stop();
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
      stopWatching();
      helpers.stop();
      for (const s of sockets) s.terminate();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      // A backup, at most once an hour, after the evening is saved and before another Table may start.
      if (!welcome.active) await backups.atClosing();
      releaseLock();
    },
  };
}
