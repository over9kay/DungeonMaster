# The Lemuria Table as an Installable Windows App — Plan

> **For agentic workers:** this is a phased roadmap. Before each phase is built, it gets its own step-by-step
> plan (superpowers:writing-plans), carried out with superpowers:subagent-driven-development or
> superpowers:executing-plans. Phase plans go in this folder as `2026-..-installer-phase-N-<name>.md`.

**Goal:** a `Lemuria Table Setup.exe` that puts the Table on a Windows PC with a Start-menu icon and its own
window. No Node, Python, black console window or command line is needed, and your campaigns are never
touched by installing, updating or uninstalling.

**Architecture:** the existing server and window are wrapped in **Electron**, which supplies its own Node and
its own window, and packaged by **electron-builder** as a per-user NSIS installer (no admin rights needed).
Program, app data and campaigns live in three separate places. The heavy parts (speech, local pictures,
ChatGPT painter) are **optional add-ons** that the Table downloads and sets up the first time they are
switched on. It uses **uv** to fetch its own Python, so Python never has to be installed on the PC.

**Tech stack:** Electron, electron-builder (NSIS), esbuild (bundles the server), the existing Vite build of the
window, uv (Python and packages), and the existing Claude Agent SDK with its bundled `claude.exe`.

**Spec:** `2026-11-28-project-review.md` (finding S1 and the sizes in S6) and the original design
`2026-11-25-table-app-design.md`.

## In short

Today the Table only runs because this PC has Node, Python 3.12, two hand-built Python environments and
11 GB of downloaded models in the right places, and because the program sits two folders under your
campaigns. The plan turns that into five steps:

1. **Separate program from data.** Nothing changes at the table; your campaigns stay where they are.
2. **A proper window.** The Table opens in its own window, as a regular app, and the black window goes away.
3. **Add-ons set themselves up.** Speech and local pictures get an "Install" button instead of manual setup.
4. **First start on a new PC.** A short welcome: where the campaigns go, sign in to Claude, choose add-ons.
5. **The installer itself.** Build `Setup.exe`, with update and uninstall that keep your data.
6. **A version for other people.** The GM uses each PC's own Claude sign-in (decided 2026-11-28), with their own picture and voice keys,
   updates from a release page.

Each step leaves a Table you can play with. Steps 1 and 2 are worth doing even without an installer.

**Decided 2026-11-28: the Table will also be given to other people.** Steps 1–5 stay the same. Step 6 and the
three blocking questions in **"Before giving it to others"** at the end are added. You decided that every copy plays
the GM on the PC's own Claude sign-in, as on your PC. Anthropic's SDK documentation does not allow that for apps given
to others unless Anthropic approves, so **ask Anthropic for approval before sharing**.

## Global constraints

- **$0 for you:** no paid services, keys or certificates on your side. Consequence: unless the free signing route
  in Step 6 works out, the installer is **not code-signed**, so Windows SmartScreen shows "Windows protected your
  PC" the first time, and people click *More info → Run anyway*.
- **On your own PC** the GM runs on your **Claude login**, never an API key (keep `index.ts:26` and the
  `apiKeySource` check). **On other people's PCs** the GM runs the same way, on that PC's own Claude sign-in
  (decided 2026-11-28); sharing waits for Anthropic's approval (see the end of this plan).
- Speech stays local (Whisper + Piper); pictures stay Cloudflare free tier / local / ChatGPT / GM drawings.
- One shared screen and keyboard; German and English.
- The players **never open Claude Code or a terminal**. Every setup step happens in the Table's window.
- Every campaign keeps all its data in its own folder; existing campaigns in `C:\AIProjects\BarbariansOfLemuria`
  keep working without being moved.
- The GM skill's `SKILL.md` ships **unchanged** as the backup copy; it is not edited without your go-ahead.
- The installer never contains: `*.env` keys, `settings.json`, `azure-usage.json`, campaign folders, the
  rulebook PDF, `.git`, tests, trials, Python environments or downloaded models.
- Installing, updating and uninstalling never delete campaigns, keys or settings.
- Windows 10/11 x64 only (the code already assumes Windows paths; `claude.exe` is the win32-x64 build).

## Where things will live (the core decision)

| What | Today | After |
|---|---|---|
| Program | `rpg tools\table-app` | `%LOCALAPPDATA%\Programs\Lemuria Table\` (replaced by each update) |
| Settings, keys, Azure usage | `table-app\settings.json`, `*.env`, `azure-usage.json` | `%APPDATA%\Lemuria Table\` |
| Undo copies, deleted campaigns | `rpg tools\undo-history`, `rpg tools\deleted campaigns` | `%APPDATA%\Lemuria Table\undo-history`, `...\deleted campaigns` |
| Add-ons (Python, venvs, voices) | `table-app\speech\.venv`, `pictures-local\.venv`, `speech\voices` | `%LOCALAPPDATA%\Lemuria Table\addons\speech`, `...\pictures` |
| Model downloads | `%USERPROFILE%\.cache\huggingface` (11 GB) | unchanged by default (shared with your existing download, nothing fetched twice) |
| Campaigns | `C:\AIProjects\BarbariansOfLemuria\<saga>` | a **campaigns folder you choose** (default `Documents\Lemuria Table`; on this PC: the existing folder) |
| GM skill backup | `rpg tools\GMSkill\SKILL.md` | inside the program (`resources\gm-skill\SKILL.md`) |

The GM's access rules change from "the project except `rpg tools`" to "only the campaigns folder". That is
simpler, and because undo copies and deleted campaigns move out of it, the GM still cannot see them.

## Review focus (the things most likely to go wrong)

1. **Campaigns folder chosen as something huge or private** (e.g. `C:\` or the user folder): the GM could then
   read everything under it. → Refuse drive roots, the user profile itself and system folders; tests in Phase 1.
2. **First start with no Claude sign-in**: the GM silently fails. → The welcome screen checks sign-in and
   offers sign-in from the window (Phase 4). *Still to find out:* whether the bundled `claude.exe` can be signed
   in without a terminal (e.g. `claude setup-token` / a browser sign-in started from the app) — Phase 4 begins
   with this check.
3. **Add-on download interrupted or no NVIDIA card**: half-installed speech must not break the Table. → Install
   into a temp folder and rename only when complete; speech falls back to CPU Whisper (already in `speech.py`);
   local pictures are offered only with an NVIDIA card.
4. **Port 4747 already in use / Table started twice**: → single-instance lock (a second start focuses the
   open window); helpers get any free port.
5. **A Claude plan's usage limit is reached mid-evening**: → the Table already says so plainly and keeps
   everything saved; play continues when the limit resets (no money is involved, so no spending limit is needed).
6. **Update while playing, or uninstall**: → the installer closes the running Table first; uninstall leaves
   `%APPDATA%`, add-ons and campaigns in place (and says so), with an optional "also remove add-ons" tick-box.

---

## Phase 1 — Separate program from data (no visible change)

**Status (2026-11-28): built** on branch `installer-phase-1-paths`, merged into `main` the same day (details and what differs from below:
`2026-11-28-installer-phase-1-paths.md`). Differences: the `rpg tools` rule in `permissions.ts` was **kept**,
because on this PC the old key files and the program still sit inside the campaigns folder; the program and
data folders are blocked in addition. The skill backup has **not** moved yet (still `rpg tools\GMSkill`; it moves
into the program in Step 5). Speech and picture environments stay in the program folder until Step 3.

**Outcome:** the same Table, started the same way, but every path comes from one place and no file is written
into the program folder.

**Files:**
- Create `server/paths.ts`: `resolvePaths(env): AppPaths` with `program`, `appData`, `addons`, `campaigns`,
  `undoHistory`, `deletedCampaigns`, `skillBackup`. Values come from, in order: command-line/env overrides
  (`LEMURIA_DATA`, `LEMURIA_CAMPAIGNS`), then `appData\config.json` (`campaignsFolder`), then defaults.
- Modify `server/config.ts`: remove `APP`/`PROJECT_ROOT` derivation; settings file → `appData\settings.json`.
- Modify `server/index.ts`, `campaigns.ts`, `table.ts` (`HISTORY_FOLDER`), `accounts.ts`, `azureVoice.ts`
  usage file, `skill.ts`, `permissions.ts`.
- `permissions.ts`: the GM root is the campaigns folder; drop the `rpg tools` special case (keep `.claude`
  blocked and the `undone.md` rule).
- Add `validateCampaignsFolder(p): string | null` (reason when refused: drive root, `%USERPROFILE%` itself,
  `Windows`, `Program Files`, the program or app-data folder).
- One-time move on first start: if `table-app\settings.json`, `*.env`, `azure-usage.json`, `undo-history`,
  `deleted campaigns` exist at the old places, **copy** them to app data (originals left as they are), and set
  `campaignsFolder` to `C:\AIProjects\BarbariansOfLemuria`.
- Also fix review items Q2 (one copy of each constant) and S3 (`settings.default.json`).

**Tests:** `paths.test.ts` (override order, defaults), `validateCampaignsFolder` cases, permission tests rewritten
for "campaigns folder only" (keep every existing escape test: `..`, junctions, `~1` names, UNC), the one-time move
(copies, never overwrites existing app-data files).

**Done when:** all tests pass; a throwaway saga plays start-to-finish (voice off, never in `Test` or a real
campaign); `git status` stays clean after playing.

## Phase 2 — Its own window (Electron)

**Status (2026-11-28): built and merged into `main`** (branch `installer-phase-2-window`; Electron 45.5, esbuild bundles in `build\`).
What it does: the `server/app.ts` `startTable()` is shared by the browser launcher (`server/index.ts`) and the window
(`electron/main.ts`). Only one Table runs at a time (a named pipe, plus Electron's single-instance lock).
The port falls back to a free one when 4747 is taken. The microphone and full screen are allowed only for the
Table's page, and other links open in the normal browser. The log goes to `%APPDATA%\Lemuria Table\logs\table.log`,
and the window's browser data to `...\window`. The shortcut `rpg tools\The Lemuria Table.lnk` starts it.
Checked on the real PC: the window shows the start page, the Claude sign-in check works from inside the window, a
real GM turn ran in it (throwaway folders), a second start brings the open window to the front, and Quit and
closing the window both leave no helper behind. The one-Table lock is a named pipe. Record:
`2026-11-28-installer-phase-2-window.md`. **Not checked:** push-to-talk with a real microphone in the window, and
pictures by ChatGPT (Codex) from the window. Still open: the app icon (comes with Step 5), the speech/picture helper ports
(still fixed), and retiring `Start the Table.cmd` (your call).

**Outcome:** double-clicking a shortcut opens the Table in its own window with its own icon; closing the window
stops everything; no console window.

- Bundle the server with **esbuild** into `build/server.mjs` (replaces `tsx` at runtime, review Q8). Mark
  `@anthropic-ai/claude-agent-sdk` and `@openai/codex` as external: they start real `.exe`/`.js` files that must
  stay on disk.
- Create `electron/main.ts`: single-instance lock; start the server in-process on a free port
  (`PORT` stays the default 4747, falls back to another if taken; `origin.ts` reads the actual port);
  open a `BrowserWindow` at it; grant microphone permission only to that origin; Quit button → `app.quit()`
  instead of `quit.flag` + `process.exit`; log to `%APPDATA%\Lemuria Table\logs\table.log` (rotated).
- Spawn `claude.exe` and Codex with `ELECTRON_RUN_AS_NODE=1` where `process.execPath` is used (`index.ts:77`,
  `codexPainter.ts`), since Electron's executable is not plain Node.
- Keep `npm start` (browser) working for development; add `npm run app` (Electron).
- Retire `Start the Table.cmd` once the shortcut works.

**Tests:** existing suites unchanged; new tests for free-port fallback and the single-instance hand-off (logic
only); one manual check that microphone, voice playback and pictures work in the Electron window.

**Done when:** a throwaway evening runs in the Electron window with speech on, then quits leaving no Python or
Node process behind (check Task Manager).

## Phase 3 — Add-ons that install themselves

**Status (2026-11-28): built for speech and local pictures** on branch `installer-phase-3-addons`, merged into `main` the same day.
Record: `2026-11-28-installer-phase-3-addons.md`. Tested by automatic tests only: you chose not to download uv or
run a real install, so no real install has run yet. `uv.exe` is not in `table-app\tools`, so on a PC without the
hand-made environments, Install would say the installer tool is missing until Step 5 ships uv. Not done in this
step: the ChatGPT painter (Codex) as an add-on, choosing and downloading extra Piper voices, pinned package
versions (lock files), and free ports for the helpers.

**Outcome:** on a PC without them, the Accounts & keys page ("This PC") shows *Speech: Install (about 3 GB)* and
*Pictures on this PC: Install (about 12 GB, NVIDIA only)*; one click does everything with a progress bar.

- Ship **uv.exe** (single 30 MB file) in the program. Install = `uv python install 3.12` →
  `uv venv` in `addons\<name>.partial` → `uv pip install -r requirements.txt` (torch from the CUDA index for
  pictures) → rename `.partial` to final. Versions are pinned (turn `requirements.txt` into lock files with
  `uv pip compile`).
- Piper voices: download the chosen `.onnx` files on demand from the Piper voices repository instead of shipping
  0.7 GB; the 9 `.onnx.json` files stay in the program.
- Whisper and SDXL-Turbo still download on first use (as today), with a "downloading model" status instead of
  a long "warming up".
- One `PythonHelper` class for speech and local pictures (review Q3), taking the venv folder from `AppPaths`.
- **ChatGPT painter (Codex, 0.5 GB):** also an add-on, installed by downloading the pinned
  `@openai/codex` package into `addons\codex`. Shipping it would double the installer for a rarely used option.
- Detect an NVIDIA card (`nvidia-smi` present) before offering local pictures.
- Each add-on gets a Remove button that deletes its `addons` folder only.

**Tests:** install steps with a fake runner (success, failure halfway leaves no `.partial` behind and the Table
working, retry), GPU detection, helpers found in the new place.

**Done when:** on a second Windows user account with nothing installed, both add-ons install from the window
and speech works.

## Phase 4 — First start on a new PC

**Status (2026-11-28): built and merged into `main`** (branch `installer-phase-4-welcome`).

Sign-in works through the bundled `claude.exe`:
- `auth login --claudeai` opens the browser sign-in page and finishes by itself.
- `auth status --json` reports the result.
- The window shows a fallback link and a paste-code box.

Also new in this step: a repair screen for a campaigns folder that cannot be found, and a `LEMURIA_WELCOME=1` switch for testing.

Record, review and checks: `2026-11-28-installer-phase-4-welcome.md`.

**Outcome:** a three-screen welcome the first time the Table opens:

1. **Campaigns folder** — default `Documents\Lemuria Table`, or *Choose…* (e.g. an existing
   `BarbariansOfLemuria` folder; its sagas show up at once). Uses `validateCampaignsFolder`.
2. **Claude sign-in** — shows `checkClaude` (`accounts.ts:93`). If not signed in: a *Sign in to Claude* button.
   **First task of this phase:** find out, with the bundled `claude.exe`, which sign-in can run from a button
   without a terminal (opening the browser sign-in in a hidden helper, or `setup-token`). If none can, the
   fallback is a one-time sign-in window that the Table opens and closes itself, with plain instructions.
3. **Add-ons** — speech, local pictures, ChatGPT painter, with sizes; can be skipped and done later.

The GM skill: if it is not installed for Claude, the Table already uses its backup (`skill.ts`), which now ships
inside the program. Nothing to do.

**Done when:** on a second Windows user account the welcome leads to a playable throwaway evening.

## Phase 5 — The installer

**Status (2026-11-28): built, tested and merged into `main`** (branch `installer-phase-5-setup`). The build is
`npm run dist`, which produces `dist-installer\The Lemuria Table Setup 1.0.0.exe` (278 MB, unsigned). It uses
one-click, per-user NSIS and `asar: false`.

Differences from the plan below:
- The uninstall question about add-ons is a Yes/No box, not a tick-box.
- Automatic updates are still left for later.

Record, review and tests: `2026-11-28-installer-phase-5-setup.md`.

- `electron-builder` with NSIS: **per-user** install (no admin prompt), Start-menu and desktop shortcut, own icon,
  "Lemuria Table" in *Apps & features*.
- `asarUnpack` for `claude.exe`, the Agent SDK, uv, `pictures-local\*.py`, `speech\*.py` and the voice `.json`
  files (programs that are started must be real files).
- Explicit `files` list (allow-list) so nothing private can slip in; a build check fails if any `*.env`,
  `settings.json`, `.pdf`, `.venv` or campaign file is in the output.
- Expected size: about 200 MB download / 600 MB installed (Electron ~100 MB, `claude.exe` ~400 MB).
- Uninstaller: keeps `%APPDATA%\Lemuria Table`, add-ons and campaigns; a tick-box removes add-ons.
- Updates: a new `Setup.exe` installed over the old one (same app id). Automatic updates via GitHub Releases are
  possible later at $0, but only once there is a place to publish to — not in this plan.
- `npm run dist` produces `dist-installer\Lemuria Table Setup <version>.exe`; version comes from `package.json`.

**Done when:** on a clean Windows (a second user account, or Windows Sandbox for the parts without GPU) the
setup installs, the Table starts from the Start menu, a throwaway saga is played, an update installs over it, and
uninstalling leaves the campaigns folder untouched.

## Phase 6 — A version for other people

**Status (2026-11-28): everything buildable is built** on branch `installer-phase-6-sharing`, merged into `main` the same day; 644 tests pass and
`Setup.exe` is rebuilt. What was added:
- Each add-on lists the licence of every part it downloads before Install. The terms were researched and cross-checked from the original sources.
- `THIRD-PARTY-NOTICES.txt` is in the installer. It lists exactly the 73 packages that ship, plus Electron, uv and `claude.exe`, and the build check requires it.
- Welcome step 3 has a privacy line and a note that the Cloudflare and Azure keys are free.
- Accounts & keys has a Help section with **Copy log**.
- A **How to play** guide is in the top bar. `Tab` now really moves to the next player's box, as the guide says.
- An independent review confirmed 5 defects, and all were fixed.
- The approval request to Anthropic is drafted in `2026-11-28-anthropic-approval-request-DRAFT.md`.

**Waiting on you:**
- Anthropic's approval.
- The rules text.
- Open source and where to publish. Automatic updates and free signing come after this.

**Licence finding:** the two standard Piper voices (`de_DE-karlsson-low`, `en_GB-alan-medium`) have unclear terms. Their sources contradict each other, and the voices they were built from are licensed for non-commercial or research use only. The window says so before Install. Decided 2026-11-28: they stay the standard voices, also for new installs.

**Outcome:** a downloadable `Setup.exe` that a stranger can install and play with, using their own accounts, without
you having to help them.

- **GM on each PC's own Claude sign-in (decided 2026-11-28).** Already built in Steps 4 and 5: the welcome signs the
  PC in with the bundled `claude.exe` (the same sign-in that Claude Code and the Claude desktop app's Code tab use),
  and the GM never uses an API key. Nothing is billed per reply. Each player's own Claude plan and its usage limits
  apply. The API-key mode and spending limit that were planned here are dropped.
  **Caution, still open:** Anthropic's Agent SDK documentation says third-party apps may not offer claude.ai login
  "unless previously approved". Before giving the Table to other people, ask Anthropic for approval (see "Before
  giving it to others" below).
- **Bring-your-own keys everywhere:** Cloudflare and Azure keys are already per-PC; the welcome screen links to
  each sign-up page with a short plain how-to. Nothing of yours (keys, campaigns, settings) is ever in the build.
- **ChatGPT painter:** left out of the public build until it is clear that OpenAI allows a third-party app to use
  a person's ChatGPT sign-in through Codex (not checked yet; the same question as for Claude).
- **Hardware without an NVIDIA card:** speech falls back to the small CPU Whisper model (slower). Local pictures
  are not offered. The welcome screen says so plainly instead of failing later.
- **Third-party licences:** the add-on installer shows each downloaded model's licence before downloading it
  (Whisper: MIT; each Piper voice has its own dataset licence; SDXL-Turbo has a Stability AI licence that limits
  commercial use). Because the models are downloaded by each person from the original source and not inside
  your installer, you do not redistribute them. Ship a `THIRD-PARTY-NOTICES.txt` for everything bundled
  (Electron, Node packages, uv, `claude.exe` under its own terms).
- **Publishing and updates ($0):** a public GitHub repository with GitHub Releases; `electron-updater` checks
  there and offers updates inside the Table.
- **Code signing ($0 route):** SignPath Foundation signs open-source projects for free (an application is needed).
  This only works if the Table's code is published as open source. Otherwise people get the SmartScreen warning,
  or signing costs about $10 a month (Azure Trusted Signing). Check current terms when applying.
- **Language and help:** the window text is mostly English with German play; a short "first evening" guide inside
  the app replaces the README for players.
- **No data leaves their PC except to the services they chose.** State that in the welcome screen; add no
  analytics or crash reporting. Logs stay local, and a *Copy log* button lets people send them to you if they want.

**Done when:** Anthropic has approved the use of players' own Claude sign-ins, and a friend on another PC installs from
the release page, signs in to Claude in the welcome, plays a short evening, and gets an update offered from a later
release.

## Before giving it to others (blocking questions)

These are not technical, and I can't decide them for you. Steps 1–5 can be built while they are open; Step 6
should not be published until all three are answered.

1. **DECIDED 2026-11-28: every copy uses the PC's own Claude sign-in, not an API key** (this replaced an earlier
   choice of API keys the same day). That is how the Table already works. **What remains:** ask Anthropic for approval
   before giving it to others, because of the sentence quoted below.
   **Claude sign-in for other people: needs Anthropic's approval or API keys.** The Agent SDK documentation
   (code.claude.com/docs/en/agent-sdk/overview, checked 2026-11-28) says Anthropic does not allow third-party
   developers to offer claude.ai login for their products, including agents built on the SDK, "unless previously
   approved", and points to API keys instead. SDK use in products is governed by Anthropic's Commercial Terms.
   So either each player pays for their own API key (Step 6 as written), or you ask Anthropic for approval first.
   Your own use on your own PC is the case this plan was originally written for.
2. **DECIDED 2026-11-28 by you: the rules may be used this way** (the GM skill ships with its rules summary as it is;
   the rulebook PDF itself is still never shipped).
   **The Barbarians of Lemuria rules.** The GM skill is a 40 KB working summary of the *Barbarians of Lemuria
   Mythic+* rulebook (Simon Washbourne), with page references, and tells the GM to open the PDF. Giving that to
   other people means distributing a summary of a commercial game's rules under its name. Options: ask the
   publisher for permission (the cleanest), or ship a version of the skill without the rules summary that
   asks each group to point the Table at their own copy of the book. Either way the PDF is never shipped and the
   game's name and logo are not used as the app's branding without permission. (This is not legal advice; the
   publisher's answer settles it.)
3. **DECIDED 2026-11-28: open source** (you left the choice to Claude; recommended: MIT licence on GitHub, with
   GitHub Releases as the free download place that fan-forum posts link to). Where to publish is still open.
   **Open source or not.** Publishing the code (e.g. MIT licence) makes free signing possible and lets others
   check the code's safety. Keeping it closed means the SmartScreen warning or paying for signing.

## Open decisions for you

1. **Who is it for?** Decided 2026-11-28: your own PCs **and** other people (Step 6 and the blocking questions above).
2. **Electron vs. staying in the browser.** Electron gives the proper window and clean quit and adds about
   100 MB. The cheaper option (portable Node + a small launcher + Inno Setup, still opening in Edge/Chrome) keeps
   today's look but keeps the separate browser tab and is harder to quit cleanly. Recommended: Electron.
3. **ChatGPT painter and Azure voices** — keep them as add-ons, or drop them from the installed version to keep
   it simple?
