# Installer Step 2 — The Table in Its Own Window — Record

*Written after the work, as a record, not as a plan in advance. Branch `installer-phase-2-window`, 2026-11-28.*

## What was built

| Piece | File | What it does |
|---|---|---|
| One start-up for both | `server/app.ts` | `startTable({ onQuit })` starts the server, helpers and GM; returns `{ url, paths, shutdown() }`. `shutdown` saves the evening, stops speech and local pictures, and closes the server. |
| Browser launcher | `server/index.ts` | Used by `Start the Table.cmd` (`npm start`). It writes `quit.flag` on Quit and opens the browser. |
| One Table at a time | `server/instance.ts` | A named pipe per data folder (`\\.\pipe\lemuria-table-<hash>`). Windows frees it however the Table ends, so a crash never locks the Table out. |
| Free port | `server/instance.ts` | Uses 4747, or any free port when another program has it. |
| The window | `electron/main.ts` | Electron 45.5. Single window (a second start brings it to the front). The microphone and full screen are allowed only for the Table's page, and other links open in the normal browser. The small View menu (Alt) has zoom, full screen and reload; there is no Ctrl+W or Ctrl+Q. Its browser data goes to `<data>\window`. |
| Log | `electron/log.ts` | `<data>\logs\table.log`; a log over 5 MB becomes `table.old.log` at the next start. |
| Bundles | `scripts/build-server.mjs` | esbuild builds `build\server.mjs` and `build\electron-main.mjs`; packages stay in `node_modules`. tsx is no longer needed at run time. |
| Codex from the window | `app.ts`, `codexPainter.ts` | Codex is started with `ELECTRON_RUN_AS_NODE=1`, because `process.execPath` is Electron there. |
| Shortcut | `rpg tools\The Lemuria Table.lnk` | Runs `electron.exe` on `table-app`, which in turn runs what is in `build\`. |

## Checked on the real PC

- 507 tests pass and the type check is clean.
- The window shows the start page. The Claude sign-in check works from inside the window. The microphone permission is `granted` for the page (checked without opening the microphone).
- A real GM turn ran in the window on throwaway data and campaign folders (`LEMURIA_DATA`, `LEMURIA_CAMPAIGNS`). Opus answered in 15 s and the saga was saved. Quit then closed the window, the speech helper and the pipe.
- A second window start brings the open window to the front. Starting the window while the browser Table runs shows "already running".
- The browser launcher's Quit writes `quit.flag` and exits with code 0.

## Not checked

- Push-to-talk with a real microphone, and the narrator voice playing in the window.
- ChatGPT (Codex) pictures from the window.
- Going back to an earlier message in the window (covered by tests only).

## Left for later steps

- The app's own icon (Step 5). Speech and picture helper ports are still fixed (4749, 4750).
- Whether to retire `Start the Table.cmd` (your call).
- Electron 45 no longer downloads its program during `npm install`: run `node node_modules/electron/install.js` once after installing.
