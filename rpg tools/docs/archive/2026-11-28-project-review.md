# The Lemuria Table — Project Review

*2026-11-28. Reviewed: the whole project folder layout, `table-app` setup (package, build, git), and the server code in
`index.ts`, `config.ts`, `origin.ts`, `permissions.ts`, `skill.ts`, `gm.ts`, `speechService.ts`, `campaigns.ts`,
the outline of `table.ts`, and parts of `localPainter.ts`, `codexPainter.ts`, `accounts.ts`, `history.ts` and the window code.
Not read line by line: most of `web/`, `shared/` (maps, drawings, inventory), `tableTools.ts`, `eveningStore.ts`,
`voices.ts`, `azureVoice.ts` and the Python services. Key files (`*.env`) were deliberately not opened.*

## In short

The Table is in good health. Every one of the 485 automatic checks passes and the code has no type errors.
The code is careful, especially about safety: the GM can only touch the campaign folders, only this PC can
open the Table, and the GM's text is cleaned before it is shown.

The main weakness is not the code but **where things live**. The program, its settings, your keys, the
speech and picture software, your campaigns, deleted campaigns and the undo copies all sit mixed together in
one folder tree, and the program works out where your campaigns are from where it is itself installed.
That is fine on this PC. It is the first thing that has to change before the Table can be installed like a
normal Windows app (see the installer plan, `2026-11-28-windows-installer-plan.md`).

Everything else below is tidying up. None of it is urgent and none of it is a bug you would notice at the table.

## What is good

- **Safety of the GM's file access** (`server/permissions.ts`): every file the GM reads or writes is checked
  twice, as written and as the disk really resolves it, with Windows tricks handled (shortcuts/junctions,
  `RPGTOO~1` short names, network paths). The private folders `rpg tools` and `.claude` are off limits, and
  so is the undo record.
- **Only this PC can use it** (`server/origin.ts`, `server/index.ts:144-147, 176-180, 223-227`): the server
  listens on 127.0.0.1 only and refuses requests from other websites (protects against a web page
  quietly talking to your GM). The two Python helpers also listen on 127.0.0.1 only.
- **No paid key by accident** (`server/index.ts:26`, `server/gm.ts:166-171`): the API key variable is removed
  and the GM stops if Claude would bill a key.
- **Shown text is cleaned** (`web/components/TableScreen.tsx:22-24`, DOMPurify) and map SVGs are served with
  a sandbox policy (`server/index.ts:212`).
- **Testable design**: services take their outside world (spawn, fetch, timers, disk) as replaceable parts,
  which is why 485 tests run in 3 seconds without a GPU or network.
- **Data care**: settings and keys are written to a temp file and renamed (no half-written files); a
  settings file with a typo is never overwritten; deleted campaigns are moved aside, not destroyed.
- **Helpers never outlive the Table**: speech and picture services watch the Table's process id.
- **Good commit history** on `main`, with one branch per plan; all eight branches are already merged.

## Project structure

| # | Finding | Why it matters | Suggestion |
|---|---|---|---|
| S1 | Program, data and secrets are mixed. `config.ts:6-8` derives the campaign folder as "two folders above the app". `settings.json`, `cloudflare.env`, `azure.env`, `azure-usage.json`, `quit.flag` are written into the app folder; `undo-history` and `deleted campaigns` into `rpg tools`. | Blocks installing (Program Files is read-only; an update would replace the folder). Also makes backups awkward: your campaigns sit next to 8 GB of software. | Split into *program* / *app data* / *campaigns folder* (installer plan, Phase 1). |
| S2 | Only `table-app` is under version control. `rpg tools\docs`, `research`, `GMSkill\SKILL.md` (the GM's backup brain) and `Start the Table.cmd` are not. | A wrong edit of the skill backup or launcher cannot be undone. | Move `GMSkill` and the launcher into the `table-app` repo (e.g. `table-app\gm-skill\`, `table-app\launcher\`), or put the whole `rpg tools` folder under git with campaigns/venvs ignored. |
| S3 | `settings.json` is tracked in git **and** rewritten by the app every time you pick a voice or model, so it always shows as changed (`git status`: ` M settings.json`). | Noise; risk of committing personal choices. | Track a `settings.default.json`; ignore the real one (it moves to app data anyway in Phase 1). |
| S4 | Leftovers and trial material sit in the working folders: `rpg tools\backup-before-migration`, `picture-trial`, `deleted campaigns` (6 old sagas), `barbarians-of-lemuria-dungeon-master.zip`, `table-app\trials`, and the rulebook PDF at the top of the project. | Clutter, and the PDF must never end up inside an installer (it is a copyrighted book). | Your call what to delete; nothing here is needed to play. |
| S5 | `.claude\launch.json` contains absolute paths into this PC. | Breaks as soon as the folder moves. | Use `npm start -- --no-open` with the folder as working directory. |
| S6 | The software the Table downloads is large: speech `.venv` 2.3 GB, local pictures `.venv` 4.9 GB, Piper voices 0.7 GB, model cache (`%USERPROFILE%\.cache\huggingface`) 11 GB, `claude.exe` 0.4 GB, Codex 0.5 GB. | Decides what an installer can contain (installer plan). | — |

## Code quality

| # | Finding | Where | Suggestion |
|---|---|---|---|
| Q1 | `table.ts` (856 lines) does everything an evening does: starting, rounds, going back, pictures, maps, inventory, drawings, voices, accounts. `TableScreen.tsx` (644 lines) is the same for the window. | `server/table.ts:126-856`, `web/components/TableScreen.tsx` | Move the picture/map/drawing tools (`makePicture` … `restoreMap`, ~250 lines) into `server/evening/pictures.ts`, and going back (`goBack`, `points`, `onTurnEnd`) into its own file. Split `TableScreen` into story, players column, pictures column. Do it the next time those parts change, not as a project of its own. |
| Q2 | The same constant in several places: `GM_SKILL` in `config.ts:10`, `skill.ts:4` and `gm.ts:49`; `TOOLS_FOLDER` in `config.ts:17` and `campaigns.ts:6`; picture-source names listed in both `config.ts` and `shared/protocol.ts`. | — | Keep one copy and import it. |
| Q3 | Speech and local pictures each carry their own copy of "start a Python helper, watch it, check it is healthy, restart it". | `speechService.ts:28-50, 153-197`, `localPainter.ts:16-37` | One shared `PythonHelper` class. This matters more once the installer has to find Python in a new place (Phase 3). |
| Q4 | The local painter is stopped twice on exit. | `server/index.ts:56` and `:165` via `:167` | Remove line 56. |
| Q5 | The GM's connection to Claude bypasses the SDK's type checking (`Record<string, unknown>` options, a cast, `AsyncIterable<any>`, `m?.type` guesses). | `server/gm.ts:136-203` | Use the SDK's `Options` and `SDKMessage` types; then an SDK update that renames a field is caught by the type check instead of silently breaking the GM. |
| Q6 | Three message types ("sendRound", "startEvening", account messages) skip the one-at-a-time queue. A second "Start evening" click while one is starting runs in parallel. | `server/index.ts:244-248` | Let `startEvening` refuse while an evening is starting (a simple flag in `Table`). |
| Q7 | `party.md` is checked for changes every 0.4 s by a timer. | `server/index.ts:252-274` | Fine as it is; `fs.watch` would be lighter but is less reliable on Windows. Leave it. |
| Q8 | `npm start` rebuilds the window on every launch, and the server runs through `tsx`, which is a developer tool (in `devDependencies`). | `package.json` | Build once; run the server from built JavaScript (needed for the installer anyway, Phase 2). |
| Q9 | `package.json` still has blank `description`/`author`, a `main` that does not exist, and no `typecheck` script (`tsc` passes, but nothing runs it). | `package.json` | Add `"typecheck": "tsc -p ."` and fill in the name/version properly. |
| Q10 | Keys are stored as plain text files in the app folder. | `accounts.ts:14-32` | Acceptable on a personal PC. When moving them to app data (Phase 1), consider Windows' own protection (DPAPI) so they are tied to your Windows login. |
| Q11 | Fixed ports 4747 / 4749 / 4750. If something else uses one, the Table fails to start with a technical error. | `config.ts:11-15` | Show a plain message, or pick a free port for the two helpers (only the Table talks to them). |

## Documentation

| # | Finding | Suggestion |
|---|---|---|
| D1 | README is a little out of date: "Pictures and maps (later)" (both exist), and the settings section lists 2 of 4 settings (`pictures` and `voices` missing). | Update those two sections. |
| D2 | The memory note and README disagree on details over time (e.g. local pictures model vs. the `claude` picture setting in use now). | Keep README as the one place that describes how the Table works today. |
| D3 | No "how to set this up on a new PC" guide; Python 3.12 path in README is this PC's own. | Becomes the installer's job (plan). |

## Suggested order

1. Quick tidy (an hour): Q2, Q4, Q9, S3, S5, D1.
2. Before or as part of the installer: S1 (split data from program), Q3, Q8, Q11.
3. When those files are next touched: Q1, Q5, Q6.
4. Your decision: S2 (what to put under version control) and S4 (what to delete).
