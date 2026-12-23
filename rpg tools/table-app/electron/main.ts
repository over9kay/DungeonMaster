// The Table in its own window. The same server as in the browser runs inside this program and the
// window shows its page; closing the window (or Quit) saves the evening and stops everything.
import path from "node:path";
import { app, BrowserWindow, clipboard, dialog, Menu, session, shell } from "electron";
import { AlreadyRunning, startTable, type RunningTable } from "../server/app.ts";
import { logToFile } from "./log.ts";

const TITLE = "The Table";
const dataDir = process.env.LEMURIA_DATA || path.join(app.getPath("appData"), "Lemuria Table");
// The window's own browser data (zoom, layout, voice choice) goes into a subfolder of the Table's data.
app.setPath("userData", path.join(dataDir, "window"));

let running: RunningTable | null = null;
let win: BrowserWindow | null = null;
let stopped = false;
let relaunchAfterQuit = false;

// One window only: starting the Table again brings the open window to the front.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  logToFile(path.join(dataDir, "logs"));
  app.on("second-instance", () => {
    // Started again while this one is still closing after the window closed: it opens again once it has quit.
    if (!win) {
      if (stopped) relaunchAfterQuit = true;
      return;
    }
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(open, (e) => fail(e));
}

function fail(e: unknown): void {
  console.error("The Table could not start:", e);
  const text =
    e instanceof AlreadyRunning
      ? "The Table is already running on this PC, in a browser tab started from the black window. Close that one first."
      : `The Table could not start.\n\n${e instanceof Error ? e.message : String(e)}\n\nDetails are in ${path.join(dataDir, "logs", "table.log")}.`;
  dialog.showErrorBox(TITLE, text);
  stopped = true;
  app.quit();
}

async function open(): Promise<void> {
  try {
    running = await startTable({
      onQuit: () => app.quit(),
      // The real Documents folder, also when OneDrive has moved it.
      documentsDir: app.getPath("documents"),
      // The welcome's "Choose another folder…": Windows' own folder dialog, over the Table's window.
      pickFolder: async (start) => {
        const options = { title: "Choose the folder for your sagas", defaultPath: start, properties: ["openDirectory", "createDirectory"] as ("openDirectory" | "createDirectory")[] };
        const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
        return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
      },
      // "Copy log": the end of the log goes on Windows' clipboard, to paste into a message.
      copyText: (text) => clipboard.writeText(text),
    });
  } catch (e) {
    return fail(e);
  }
  const origin = new URL(running.url).origin;
  const ours = (url: string) => {
    try {
      return new URL(url).origin === origin;
    } catch {
      return false;
    }
  };

  // The microphone (push to talk) and full screen, for the Table's own page only.
  const allowed = new Set(["media", "fullscreen"]);
  session.defaultSession.setPermissionRequestHandler((_wc, permission, done, details) => done(allowed.has(permission) && ours(details.requestingUrl)));
  session.defaultSession.setPermissionCheckHandler((_wc, permission, requestingOrigin) => allowed.has(permission) && ours(requestingOrigin));

  // A small menu (shown with Alt): zoom, full screen, reload. No Ctrl+W or Ctrl+Q, so a stray key never closes the Table.
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: "View", submenu: [{ role: "zoomIn" }, { role: "zoomOut" }, { role: "resetZoom" }, { type: "separator" }, { role: "togglefullscreen" }, { role: "reload" }] },
    ]),
  );

  win = new BrowserWindow({
    title: TITLE,
    width: 1400,
    height: 900,
    show: false,
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // Links to other websites open in the normal browser; the window itself never leaves the Table.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url) && !ours(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (ours(url)) return;
    event.preventDefault();
    if (/^https?:/i.test(url)) void shell.openExternal(url);
  });
  win.once("ready-to-show", () => {
    win?.maximize();
    win?.show();
  });
  win.on("closed", () => (win = null));
  await win.loadURL(running.url);
}

app.on("window-all-closed", () => app.quit());

// Before the program ends, the evening is saved and the helpers on this PC are stopped.
app.on("before-quit", (event) => {
  if (stopped || !running) return;
  event.preventDefault();
  stopped = true;
  void running
    .shutdown()
    .catch((e) => console.error("Could not stop cleanly:", e))
    .finally(() => {
      if (relaunchAfterQuit) app.relaunch();
      app.quit();
    });
});
