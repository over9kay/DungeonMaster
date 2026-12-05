# Developing the Lemuria Table

For a developer, or Claude in a new session. What the Table is and how it is played: `rpg tools\table-app\README.md`.
What is built and what is open: `STATUS.md` (next to this file). Rules for Claude: `rpg tools\CLAUDE.md`.
Old plans and records: `archive\` (history only).

## Where everything lives

| What | Where |
|---|---|
| Project root (on this PC also the campaigns folder) | `C:\AIProjects\BarbariansOfLemuria`. The sagas are its subfolders; the GM works in this folder. |
| The program (dev tree, a git repo) | `rpg tools\table-app` (TypeScript: `server\`, `web\`, `shared\`, `electron\`, `tests\`, `scripts\`) |
| The GM skill, source copy | `rpg tools\GMSkill\SKILL.md` (not in git) |
| The GM skill, build copy | `rpg tools\table-app\gm-skill\SKILL.md` (git-ignored, made by `npm run dist`) |
| The installed skill Claude normally uses | `%USERPROFILE%\.claude\skills\barbarians-of-lemuria-dungeon-master\SKILL.md` |
| Data folder (config, settings, keys, Azure usage, logs, window state, undo copies, deleted campaigns) | `%APPDATA%\Lemuria Table` |
| Which folder holds the campaigns | `%APPDATA%\Lemuria Table\config.json`, field `campaignsFolder` (on a new PC: `Documents\Lemuria Table`) |
| The window's log | `%APPDATA%\Lemuria Table\logs\table.log` |
| Add-ons installed from the window (speech, local pictures, their models) | `%LOCALAPPDATA%\Lemuria Table\addons\<speech or pictures>` (does not exist on this PC) |
| The installed program (after Setup.exe) | `%LOCALAPPDATA%\Programs\` (the Setup is not installed on this PC) |
| This PC's hand-made speech setup | `rpg tools\table-app\speech\.venv`, voices in `speech\voices` |
| Models used by the hand-made setups | the Hugging Face cache, `%USERPROFILE%\.cache\huggingface` (Whisper; SDXL-Turbo from the removed local pictures) |
| The current Setup.exe | `C:\AIProjects\BarbariansOfLemuria\Installer\` |
| Background sounds (looped, in the program) | `rpg tools\table-app\web\public\ambience\<scene>.ogg`, makers in `CREDITS.txt` there; the scene list is `shared\ambience.ts` |
| Background sound originals (Freesound CC0 previews, not in git) | `rpg tools\ambience-downloads\<freesound id>.ogg`; loops remade with `table-app\scripts\make-ambience-loops.sh <downloads> <out>` (Git Bash, ffmpeg) |
| A saga's character voices | `cast.json` in the saga folder (never in go-back copies; the GM may not touch it) |
| Dev server config for Claude's preview | `C:\AIProjects\BarbariansOfLemuria\.claude\launch.json` (absolute paths) |

**Which speech and pictures setup is used:** `server\addons\locate.ts` looks first for an add-on in
`%LOCALAPPDATA%\Lemuria Table\addons\<id>\installed.json`. If there is none, it falls back to the hand-made `.venv`
in the program folder. This PC has no add-ons, so it runs speech from `table-app\speech\.venv`. The local pictures
`.venv` was removed on 2026-11-29, so local pictures are not installed on this PC.

**Kept private from the GM:** the `rpg tools`, `Installer` and `.claude` folders under the campaigns folder, the program folder,
the data folder, the add-ons folder and Claude's own config folder (`server\permissions.ts`, `server\paths.ts`).
Renaming or moving `rpg tools` would open it to the GM.

**Names that must not change:** `rpg tools`, `table-app`, `GMSkill`, `speech`, `pictures-local`. The shortcut,
`Start the Table.cmd`, `launch.json` and the `.venv` all hold absolute paths.

## Set up a dev machine

1. Install Node (this PC: `C:\Program Files\nodejs`). A shell opened before Node was installed may need that folder
   added to PATH before `node`, `npm` or `npx` work.
2. In `rpg tools\table-app`: `npm install`.
3. Then `node node_modules/electron/install.js`. Electron 45 no longer downloads its program during `npm install`,
   and the window does not start without it.
4. `npm run build`.

## Build, test, typecheck

Run these in `rpg tools\table-app`:

- `npm test` (vitest) runs all tests.
- `npm run typecheck` runs `tsc -p .`.
- `npm run build` builds the page into `dist\` and bundles the server and the window program into `build\`.
  **The shortcut runs what is in `build\`, so build after every code change.**
- `npm start` builds, then runs the Table in the browser at http://localhost:4747. If 4747 is taken, it picks
  another port.
- `npm run app` builds, then opens the Table's window.
- `npm run icon` redraws the icon in `build-resources\`.

## Launchers

- `rpg tools\The Lemuria Table.lnk` starts `table-app\node_modules\electron\dist\electron.exe` on the dev tree, which
  runs `build\electron-main.mjs`. It is not an installed copy.
- `rpg tools\Start the Table.cmd` runs `npm start` (the browser version) and closes itself when Quit is pressed
  (`quit.flag` in the data folder).
- Only one Table runs at a time, in the window or the browser (a named pipe lock).

## Making the Setup (npm run dist)

1. Bump `"version"` in `package.json`.
2. `npm run dist`. It runs `npm run build`, then `scripts\prepare-dist.mjs`, then electron-builder, then
   `scripts\check-dist.mjs`.
   - prepare-dist fetches `tools\uv.exe` (checksum-checked) if it is missing. It copies `..\GMSkill\SKILL.md` byte for
     byte into `gm-skill\` and writes `THIRD-PARTY-NOTICES.txt`.
   - check-dist refuses the build if anything private got in (keys, settings, sagas), or if a needed part is missing.
   - **Each build downloads Electron's packaged program again (about 110 MB).** Ask the owner before building.
3. electron-builder writes `dist-installer\The Lemuria Table Setup <version>.exe`. The last step,
   `scripts\copy-setup.mjs`, copies it into `C:\AIProjects\BarbariansOfLemuria\Installer\`, removes older Setup
   versions there and clears the build leftovers in `dist-installer\` (about 800 MB). If that step is missing from
   the `dist` script, do the same by hand.

The installed copy leaves out the ChatGPT painter (Codex, `node_modules\@openai`); see `electron-builder.yml`.
Uninstalling keeps sagas, settings and keys, and asks whether to remove speech and pictures.

## The GM skill rule

- `rpg tools\GMSkill\SKILL.md` is the source of the backup. `table-app\gm-skill\SKILL.md` is only the build copy for
  Setup.exe.
- The Table uses the installed skill when Claude has it, otherwise the backup. The backup is looked up in
  `GMSkill` first; `gm-skill` is used only where `GMSkill` does not exist (the installed program).
- **Never edit the skill without the owner's go-ahead.** When the owner has approved a new version, put it into
  `GMSkill` (and into `~/.claude/skills`, if the owner wants that); the next `npm run dist` copies it into the Setup.

## Environment variables

| Variable | What it does |
|---|---|
| `LEMURIA_DATA` | Use another data folder instead of `%APPDATA%\Lemuria Table` |
| `LEMURIA_CAMPAIGNS` | Use another campaigns folder (the welcome screen is then skipped) |
| `LEMURIA_ADDONS` | Use another add-ons folder instead of `%LOCALAPPDATA%\Lemuria Table\addons` |
| `LEMURIA_WELCOME=1` | Show the welcome screen on this PC, for testing (only when `LEMURIA_CAMPAIGNS` is not set) |

See `server\paths.ts` and `server\welcome.ts`.

## Testing safely

- Never test in a real saga, and never open the saga folders' contents. Use throwaway folders:

  ```
  set LEMURIA_DATA=%TEMP%\lemuria-test\data
  set LEMURIA_CAMPAIGNS=%TEMP%\lemuria-test\campaigns
  set LEMURIA_ADDONS=%TEMP%\lemuria-test\addons
  npm start
  ```

  Create a throwaway saga there, and delete the folders afterwards.
- For Claude's preview there is a ready entry, **`lemuria-table-test`**, in `.claude\launch.json`. It sets these
  three variables to `%TEMP%\lemuria-test\...` (written out for this PC). Make a throwaway saga there first: a
  folder with a `party.md` (see `tests\party.test.ts` for the format). The entry `lemuria-table` runs on the real sagas.
- The preview serves the built page in `dist\`: run `npx vite build` (or `npm run build`) after each change, then reload.
- Keep **GM voice** off: otherwise the GM speaks through the owner's speakers.
- Background sound is on by default. Before testing at the table, turn **Sound** off or set its volume near 0
  (in the browser console: `localStorage.setItem("table.soundVolume","0.01")`, then reload).
- Claude's preview reads the root `.claude\launch.json`, whose `lemuria-table` entry runs on the REAL folders. For a test,
  add a temporary entry that runs a `.cmd` which sets the three `LEMURIA_*` variables first, and remove it afterwards.
- A GM turn uses the owner's Claude plan. Keep live turns few.
- Never read `*.env` files (keys).
- Ask the owner before any large download (Electron, uv, speech or picture add-ons, models).

## Reinstalling speech or local pictures

- **The normal route (any PC):** Accounts & keys → **Install** under speech or pictures. It uses `tools\uv.exe` and
  installs into `%LOCALAPPDATA%\Lemuria Table\addons`, with the models in the add-on's own `models` folder. On this
  PC that would download the models again (several GB), because it does not use the Hugging Face cache.
  From the dev tree, `tools\uv.exe` must exist: `node scripts/get-uv.mjs` fetches it.
- **The old hand-made route (this PC only):** delete `speech\.venv`, then in `rpg tools\table-app\speech` run
  `"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" -m venv .venv` and
  `.venv\Scripts\python.exe -m pip install -r requirements.txt`. For local pictures, follow the lines at the top of
  `pictures-local\requirements.txt` (PyTorch from its CUDA index, then the requirements). Both use the Hugging Face
  cache, so the models already there are reused.
- Voices: the hand-made setup reads `speech\voices` (the two standard voices `de_DE-karlsson-low` and
  `en_GB-alan-medium`). Any other Piper voice (`.onnx` plus `.onnx.json`) put there shows up in the Voices menu after
  a restart. More voices: huggingface.co/rhasspy/piper-voices.

## Git

Only `table-app` is in git, and it has no remote (see `STATUS.md`). Work on a branch; merge into `main` only when the
owner says so. `rpg tools\docs`, `GMSkill` and the launchers are not in git.
