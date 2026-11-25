import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";
import type { ClientMsg, ServerMsg } from "../shared/protocol.ts";
import { migrateLegacy } from "./campaigns.ts";
import { APP, PORT, PROJECT_ROOT, SKILLS_DIR, loadSettings } from "./config.ts";
import { GmSession } from "./gm.ts";
import { isLocalHost, isLocalOrigin } from "./origin.ts";
import { Table } from "./table.ts";

// The GM runs on the Claude login of this PC, never on a paid API key.
delete process.env.ANTHROPIC_API_KEY;

// The SDK warns that our tool list auto-approves before its permission callback; the pre-tool
// hook in permissions.ts is the real gate, so that one warning is noise in the launcher window.
process.removeAllListeners("warning");
process.on("warning", (w) => {
  if ((w as NodeJS.ErrnoException).code !== "CLAUDE_SDK_CAN_USE_TOOL_SHADOWED") console.warn(`${w.name}: ${w.message}`);
});

const FIRST_SAGA = "The Dreamwine of Urceb";
const migrated = migrateLegacy(PROJECT_ROOT, FIRST_SAGA);
if (migrated) console.log(`Moved the original campaign into "${migrated}".`);

const sockets = new Set<WebSocket>();
const table = new Table({
  root: PROJECT_ROOT,
  skillsDir: SKILLS_DIR,
  settings: loadSettings(),
  makeGm: (opts) => new GmSession(opts),
  broadcast: (msg: ServerMsg) => {
    const data = JSON.stringify(msg);
    for (const s of sockets) if (s.readyState === WebSocket.OPEN) s.send(data);
  },
});

const app = express();
app.use((req, res, next) => {
  if (!isLocalHost(req.headers.host, PORT)) return void res.status(403).end();
  next();
});
const dist = path.join(APP, "dist");
app.use(express.static(dist));
app.get("/", (_req, res) => {
  res.status(404).type("text/plain").send("The window has not been built yet. Run: npm run build");
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
server.on("upgrade", (req, socket, head) => {
  const ok = req.url === "/ws" && isLocalHost(req.headers.host, PORT) && isLocalOrigin(req.headers.origin, PORT);
  if (!ok) return void socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
});

// Messages are handled one at a time so two quick clicks cannot overlap.
let queue: Promise<void> = Promise.resolve();
wss.on("connection", (ws) => {
  sockets.add(ws);
  ws.send(JSON.stringify(table.snapshot()));
  ws.on("close", () => sockets.delete(ws));
  ws.on("message", (data) => {
    let msg: ClientMsg;
    try {
      msg = JSON.parse(String(data));
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== "string") return;
    // A reply can take minutes; sending a round must not block later messages such as "stop".
    if (msg.type === "sendRound" || msg.type === "startEvening") {
      void table.handle(msg).catch((e) => console.error("table error:", e));
    } else {
      queue = queue.then(() => table.handle(msg)).catch((e) => console.error("table error:", e));
    }
  });
});

// Watch the active campaign's party.md so sheets and lane numbers stay live.
let watched = "";
let lastStamp = 0;
setInterval(() => {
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

server.listen(PORT, "127.0.0.1", () => {
  const url = `http://localhost:${PORT}`;
  console.log(`The Lemuria Table is running at ${url}`);
  console.log("Close this window to stop the Table.");
  if (!process.argv.includes("--no-open")) {
    spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
  }
});
