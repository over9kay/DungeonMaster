import type http from "node:http";
import path from "node:path";
import { WebSocket, WebSocketServer } from "ws";
import type { ClientMsg, RulebooksInfo, ServerMsg } from "../../shared/protocol.ts";
import type { AddonManager } from "../addons/manager.ts";
import type { BackupResult } from "../saga/backup.ts";
import { AGY_DOWNLOAD } from "../gm/agy.ts";
import { CODEX_DOWNLOAD } from "../gm/codex.ts";
import type { ClaudeSignIn } from "../gm/claudeSignIn.ts";
import { copyLog } from "../logTail.ts";
import { forGuest, guestMaySend, ownOrigin, type Caller, type Door } from "../door.ts";
import type { AppPaths, readConfigStatus } from "../paths.ts";
import { EVENING_FIRST, answerRulebooks, type Rulebooks } from "../rulebooks/rulebooks.ts";
import type { Table } from "../table.ts";
import { damagedConfigNotice, type Welcome } from "../saga/welcome.ts";

export interface SocketDeps {
  /** The open windows; owned by the caller, which broadcasts to them and closes them at shutdown. */
  sockets: Set<WebSocket>;
  /** The windows of guests, with their emails; the caller's broadcast tells them less. */
  guests: WeakMap<WebSocket, string>;
  /** Who a request comes from: the host, a guest, or nobody the Table lets in. */
  knock: (headers: http.IncomingHttpHeaders) => Promise<Caller | null>;
  /** The door for friends, or null while it is shut. */
  door: Door | null;
  /** The port the server listens on; known only once it listens. */
  port: () => number;
  /** An object, because the welcome may still change `paths.campaigns`. */
  paths: AppPaths;
  configStatus: ReturnType<typeof readConfigStatus>;
  welcome: Welcome;
  signIn: ClaudeSignIn;
  table: Table;
  addons: AddonManager;
  backupInfo: () => { folder: string; last: string | null };
  runBackup: (force: boolean) => Promise<BackupResult>;
  /** The rulebooks as text; without it the Rulebooks page is not answered. */
  rulebooks?: Rulebooks;
  broadcast: (msg: ServerMsg) => void;
  copyText?: (text: string) => void;
  /** Opens the window in which Google's Antigravity CLI signs in. False when it cannot be opened here. */
  googleSignIn?: () => boolean;
  /** Opens the window in which winget installs Google's Antigravity CLI. False when it cannot be opened here. */
  googleInstall?: () => boolean;
  /** Opens the window in which OpenAI's Codex signs in with a ChatGPT account. False when it cannot be opened here. */
  chatgptSignIn?: () => boolean;
  /** Opens the window in which OpenAI's own installer installs Codex. False when it cannot be opened here. */
  chatgptInstall?: () => boolean;
}

/** The windows' WebSocket at /ws: what a new window is told first, and where each message goes. */
export function attachSockets(server: http.Server, deps: SocketDeps): void {
  const { sockets, port, paths, configStatus, welcome, signIn, table, addons, backupInfo, runBackup, rulebooks, broadcast, copyText } = deps;
  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    if (req.url !== "/ws") return void socket.destroy();
    deps.knock(req.headers).then(
      (caller) => {
        if (!caller || !ownOrigin(caller, req.headers.origin, port(), deps.door)) return void socket.destroy();
        wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req, caller));
      },
      () => socket.destroy(),
    );
  });

  // Messages are handled one at a time so two quick clicks cannot overlap.
  let queue: Promise<void> = Promise.resolve();
  wss.on("connection", (ws: WebSocket, _req: http.IncomingMessage, caller: Caller) => {
    if (caller.role === "guest") {
      // A guest is told who they are and is shown the evening, or that none is being played. Nothing of the host's pages.
      deps.guests.set(ws, caller.email);
      sockets.add(ws);
      console.log(`A guest joined through the door: ${caller.email}`);
      ws.send(JSON.stringify({ type: "you", guest: caller.email } satisfies ServerMsg));
      const first = forGuest(table.snapshot());
      if (first) ws.send(JSON.stringify(first));
      ws.on("close", () => sockets.delete(ws));
      ws.on("message", (data) => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(String(data));
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== "string" || !guestMaySend(msg.type)) return;
        // A guest's "hello" is answered to that guest alone.
        if (msg.type === "hello") {
          const now = forGuest(table.snapshot());
          return void (now && ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(now)));
        }
        if (msg.type === "sendRound") void table.handle(msg).catch((e) => console.error("table error:", e));
        else queue = queue.then(() => table.handle(msg)).catch((e) => console.error("table error:", e));
      });
      return;
    }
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
      if (msg.type === "googleSignIn") {
        if (!deps.googleSignIn?.()) table.tell("The sign-in window could not be opened here. Open a terminal and type: agy login");
        return;
      }
      if (msg.type === "googleInstall") {
        if (!deps.googleInstall?.()) table.tell(`The install window could not be opened here. Get Google's Antigravity CLI from ${AGY_DOWNLOAD}, then press "Check again".`);
        return;
      }
      if (msg.type === "chatgptSignIn") {
        if (!deps.chatgptSignIn?.()) table.tell("The sign-in window could not be opened here. Open a terminal and type: codex login");
        return;
      }
      if (msg.type === "chatgptInstall") {
        if (!deps.chatgptInstall?.()) table.tell(`The install window could not be opened here. Get OpenAI's Codex from ${CODEX_DOWNLOAD}, then press "Check again".`);
        return;
      }
      if (msg.type === "claudeSignIn") {
        if (msg.action === "check") void signIn.check();
        else if (msg.action === "start") signIn.start();
        else if (msg.action === "cancel") signIn.cancel();
        else if (msg.action === "code") signIn.sendCode(msg.code);
        return;
      }
      // The log stays on this PC; this button is the only way it leaves, by the player's own paste.
      // The answer goes only to the window that asked, and is shown in the Accounts page where the button is.
      if (msg.type === "copyLog") return void ws.send(JSON.stringify({ type: "logCopied", text: copyLog(path.join(paths.appData, "logs", "table.log"), copyText) } satisfies ServerMsg));
      // "Back up now": answered to this window only, like Copy log. Not before the campaigns folder is settled.
      if (msg.type === "backupNow") {
        const answer = (text: string) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: "backupDone", text } satisfies ServerMsg));
        if (welcome.active) return void answer("Finish the welcome first, then make a backup.");
        return void runBackup(true).then((r) => answer(r.text));
      }
      // The Rulebooks page: answered to this window only. Reading a book takes a moment and never blocks the table.
      if (msg.type === "getRulebooks" || msg.type === "chooseBook" || msg.type === "removeBook") {
        if (!rulebooks) return;
        // The Game Master of a running evening was told which pages it has: they stay as they are until it ends.
        const blocked = welcome.active ? "Finish the welcome first." : table.playing ? EVENING_FIRST : null;
        const answer = (info: RulebooksInfo, said?: { ok: boolean; text: string }) => {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "rulebooks", rulebooks: info, ...(said ? { said } : {}) } satisfies ServerMsg));
        };
        // A choice that an evening overtook is said at the table, where the owner is by then.
        return void answerRulebooks(rulebooks, msg, blocked, answer, (text) => table.note(text)).catch((e) => console.error("rulebooks error:", e));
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
}
