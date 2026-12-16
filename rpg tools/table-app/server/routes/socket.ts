import type http from "node:http";
import path from "node:path";
import { WebSocket, WebSocketServer } from "ws";
import type { ClientMsg, Lane, RulebooksInfo, ServerMsg } from "../../shared/protocol.ts";
import type { AddonManager } from "../addons/manager.ts";
import type { BackupResult } from "../saga/backup.ts";
import { AGY_DOWNLOAD } from "../gm/agy.ts";
import { CODEX_DOWNLOAD } from "../gm/codex.ts";
import type { ClaudeSignIn } from "../gm/claudeSignIn.ts";
import { copyLog } from "../logTail.ts";
import { forGuest, guestMaySend, ownOrigin, type Caller, type Door } from "../door.ts";
import type { Seats } from "../seats.ts";
import { guestNameFrom, type Invite } from "../invite.ts";
import type { AppPaths, readConfigStatus } from "../paths.ts";
import { EVENING_FIRST, answerRulebooks, type Rulebooks } from "../rulebooks/rulebooks.ts";
import type { Table } from "../table.ts";
import { damagedConfigNotice, type Welcome } from "../saga/welcome.ts";

export interface SocketDeps {
  /** The open windows; owned by the caller, which broadcasts to them and closes them at shutdown. */
  sockets: Set<WebSocket>;
  /** The windows of guests, with their emails; the caller's broadcast tells them less. */
  guests: WeakMap<WebSocket, string>;
  /** The pages of guests who came by an invitation; the caller closes them when the invitation ends. */
  invited: Set<WebSocket>;
  /** "Invite friends", or null on a Table with an address of its own. */
  invite: () => Invite | null;
  /** Which character each guest plays this evening, and what they said that waits for the host. */
  seats: Seats;
  /** True when the host has "send immediately" switched on: a guest's words then go to the GM at once. */
  sendAtOnce: () => boolean;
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

  const { guests, seats } = deps;
  const tell = (ws: WebSocket, msg: ServerMsg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg));
  /** The open pages of one guest (a phone and a laptop, say). */
  const pagesOf = (email: string) => [...sockets].filter((s) => guests.get(s) === email && s.readyState === WebSocket.OPEN);
  /** The characters at the table now; none while no evening is played. */
  const lanesNow = (): Lane[] => {
    const now = table.snapshot();
    return now.type === "evening" ? now.lanes : [];
  };
  /** Tells a guest's pages who they are: their character, and whether their words still wait for the host. */
  const tellGuest = (email: string) => {
    const lane = seats.of(email);
    for (const page of pagesOf(email)) tell(page, { type: "you", guest: email, lane, waiting: seats.waiting(lane) });
  };
  /** To the host's windows only. */
  const tellHosts = (msg: ServerMsg) => {
    for (const s of sockets) if (!guests.has(s)) tell(s, msg);
  };
  wss.on("connection", (ws: WebSocket, _req: http.IncomingMessage, caller: Caller) => {
    if (caller.role === "guest") {
      // A guest is told who they are and is shown the evening, or that none is being played. Nothing of the host's pages.
      // Who came through Cloudflare Access is known by their email. Who came by an invitation says a name first; until
      // then their page is told nothing (it is not among the windows the Table speaks to).
      let email = caller.email ?? "";
      const join = (who: string) => {
        email = who;
        guests.set(ws, who);
        sockets.add(ws);
        console.log(`A guest joined through the door: ${who}`);
        // Who they are comes first, so the host's start page never flashes on a guest's screen.
        tellGuest(who);
        const first = forGuest(table.snapshot());
        if (first) ws.send(JSON.stringify(first));
        tell(ws, { type: "seats", seats: seats.list() });
      };
      if (caller.email === null) {
        deps.invited.add(ws);
        tell(ws, { type: "you", guest: "", askName: true });
      } else join(caller.email);
      ws.on("close", () => (sockets.delete(ws), deps.invited.delete(ws)));
      ws.on("message", (data) => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(String(data));
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== "string" || !guestMaySend(msg.type)) return;
        if (!email) {
          // Nothing but a name is taken from a guest who has none yet. (A name has no @, so it is never someone's email.)
          const name = msg.type === "name" ? guestNameFrom(msg.name) : null;
          return void (name ? join(name) : tell(ws, { type: "you", guest: "", askName: true }));
        }
        if (msg.type === "name") return;
        // A guest's "hello" is answered to that guest alone.
        if (msg.type === "hello") {
          tellGuest(email);
          const now = forGuest(table.snapshot());
          if (now) tell(ws, now);
          return void tell(ws, { type: "seats", seats: seats.list() });
        }
        if (msg.type === "sit") {
          const laneId = msg.laneId === null ? null : Number(msg.laneId);
          const had = seats.of(email);
          const ok = seats.sit(email, laneId, lanesNow(), (other) => pagesOf(other).length > 0);
          tellGuest(email);
          if (!ok) return;
          // The host's box of a character that was left keeps no words of a guest who is gone from it.
          if (had !== null && had !== laneId) tellHosts({ type: "guestLine", laneId: had, text: "" });
          return void broadcast({ type: "seats", seats: seats.list() });
        }
        // From here on a guest plays: only as the character they sat down as.
        const lane = seats.of(email);
        if (lane === null || !lanesNow().some((l) => l.id === lane)) return;
        if (msg.type === "sendRound") {
          const mine = (Array.isArray(msg.entries) ? msg.entries : []).find((entry) => entry?.laneId === lane);
          const text = typeof mine?.text === "string" ? mine.text.trim().slice(0, 4000) : "";
          // The host decides when the round goes to the GM, unless they chose that every line goes at once.
          if (deps.sendAtOnce()) {
            return void table.handle({ type: "sendRound", entries: [{ laneId: lane, label: "", text }], only: true }).catch((e) => console.error("table error:", e));
          }
          seats.hold(lane, text);
          tellHosts({ type: "guestLine", laneId: lane, text });
          return void tellGuest(email);
        }
        // Dice and live numbers: their own character's. (The fight board is the whole table's.)
        if (msg.type !== "fightClick" && (msg as { laneId?: unknown }).laneId !== lane) return;
        queue = queue.then(() => table.handle(msg)).catch((e) => console.error("table error:", e));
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
    tell(ws, { type: "invite", invite: deps.invite()?.info() ?? null });
    // Who of the guests plays whom, and what they have said for this round so far.
    tell(ws, { type: "seats", seats: seats.list() });
    for (const line of seats.held()) tell(ws, { type: "guestLine", ...line });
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
      // "Invite friends": the host's alone, and answered to the host's windows.
      if (msg.type === "invite") {
        const invite = deps.invite();
        if (!invite) return void tell(ws, { type: "invite", invite: null });
        if (msg.action === "start") return void invite.start(typeof msg.emails === "string" ? msg.emails.slice(0, 4000) : "").catch((e) => console.error("invite error:", e));
        if (msg.action === "stop") return void invite.stop();
        if (msg.action === "install" && !invite.install()) table.tell("The install window could not be opened here. Open a terminal and type: winget install Cloudflare.cloudflared");
        return void tell(ws, { type: "invite", invite: invite.info() });
      }
      // The host takes a character back from a guest (who can choose again, that one or another).
      if (msg.type === "unseat") {
        const guest = seats.free(Number(msg.laneId));
        if (!guest) return;
        tellGuest(guest);
        tellHosts({ type: "guestLine", laneId: Number(msg.laneId), text: "" });
        return void broadcast({ type: "seats", seats: seats.list() });
      }
      // The round goes to the GM: the guests whose words are in it are told that they wait no longer.
      if (msg.type === "sendRound" && Array.isArray(msg.entries)) {
        const gone = seats.sent(msg.entries.map((entry) => Number(entry?.laneId)));
        for (const guest of seats.guestsOf(gone)) tellGuest(guest);
      }
      if (msg.type === "sendRound" || msg.type === "startEvening" || msg.type === "getAccounts" || msg.type === "saveKey" || msg.type === "removeKey") {
        void table.handle(msg).catch((e) => console.error("table error:", e));
      } else {
        queue = queue.then(() => table.handle(msg)).catch((e) => console.error("table error:", e));
      }
    });
  });
}
