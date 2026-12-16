# Handoff (2026-12-16)

For the next Claude session. Read `rpg tools\CLAUDE.md` first (the rules, and the git rules), then this, then
`STATUS.md` (what is built, what is open) and `DEVELOPING.md` (where things are, how to build and test). The owner is
not a developer: explain in plain words.

## Where things stand

- **The overhaul to several games is finished and merged** (stages 0 to 7 and Shadowrun at full depth, pull requests
  2 to 15; The Table 2.1.0). One GM skill (`GMSkill\SKILL.md`, the core) plus a pack per game: Barbarians of Lemuria
  (`bol`), Fate Core (`fate`), Shadowrun 5 (`shadowrun-5`). The long record of every stage, how each was checked and
  what the reviews changed is in `archive\2026-12-07-overhaul-handoff.md` (history; the files it names have partly
  moved since).
- **The fight has its own tab** (pull request 17, merged).
- **Google can play the GM** (pull request 18, merged) once Google's Antigravity CLI (`agy`) is installed. The
  owner's PC has only Google's Antigravity app so far (checked 2026-12-16), so it has not played there yet.
- **Version 2.2.0** (pull request 23, branch `claude/project-thread-dfjuc2`): **ChatGPT can play the GM** too,
  through OpenAI's Codex (`codex app-server`) on the owner's ChatGPT plan; Google's **Check again** finds a CLI installed after the Table
  started, with an Install button and the plan's allowance on Accounts & keys; all tests pass on Linux; the start
  of the program, the start page and the dice tray split into parts; no known weaknesses in the Setup's build tools
  (electron-builder 27). ChatGPT answered once for real on the owner's PC (2026-12-16); a whole evening is still to
  be played (an open item in `STATUS.md`). The Setup in `Installer\` is 2.2.0, built on 2026-12-16.
- **The code was sorted into folders on 2026-12-15** (pull requests 19 and 20, merged): the server's files
  lie in `server\gm`, `saga`, `voice`, `rulebooks`, `table` and `pictures`, the tests' shared helpers in
  `tests\helpers`. The table in `DEVELOPING.md`, "How the program's code is laid out", says what is where. No
  behaviour changed. The two files of over 1000 lines were split the same day: `server\table.ts` into parts in
  `server\table` (`start.ts`, `gmTalk.ts`, `startPage.ts`, `voices.ts`), the fight board into `server\table\fightBoard\`.
- **The docs were brought up to date on 2026-12-15:** the player's guide (`table-app\README.md`) covers dice,
  fights, background sound and the looks and names all three packs; `STATUS.md` lost the open items that were done.

## What needs the owner's word

Merging any pull request (a bare "merge" is their yes); any change to the GM skill or to a pack that is already
played (show the wording first and list it in the pull request); any large download (Electron for a new Setup,
uv, speech or picture add-ons, models).

## Things to know before going on

- **The owner's folder is on the work branch `claude/project-thread-dfjuc2`** since 2026-12-16 (the 2.2.0 Setup was
  built there), so the owner plays 2.2.0. Once pull request 23 is merged, switch the folder back to `main`
  (`git switch main`, then `git pull --ff-only`) and run `npm ci` in `table-app`.
- **`Start the Table.cmd` builds and runs the checked-out code; the shortcut runs the last build** (`build\`,
  `dist\`). After changing code or checking out another branch, run `npm run build`, or the shortcut still runs the
  older build. The build and the packs go together: a pack of an older `format` is refused.
- **Never check out a commit from before the sagas moved into `Campaigns\`** (`b4a397b` or older): it would move
  them back out.
- **Never judge the Table's real settings from inside a Claude session in the desktop app.** The session sees a
  private, stale copy of `%APPDATA%\Lemuria Table`. The owner's real backups are in
  `Documents\Lemuria Table Backups`.
- **A test Table needs its own backup folder** (see "Testing safely" in `DEVELOPING.md`).
- **Backups are about 190 MB each**, because the project's history holds the sagas' pictures.
- **Claude's 30 days** were left alone; the recap is the way out.
- **All tests pass on Linux too** (a cloud session), since version 2.2.0: Windows-looking paths in the tests keep
  Windows' rules, and real temporary folders there follow that system's own (`server\pathRules.ts`). Only the three
  tests that make zips with Windows' own tools run on Windows alone. GitHub runs the type check and all tests on
  Windows for every pull request (`.github\workflows\tests.yml`).
- Heredocs in the Bash tool halve backslashes. Write Windows paths in tests with the Edit tool.
- There is no `gh` on the owner's PC: pull requests are opened and read in the app's browser pane, where the owner
  is signed in to GitHub, or from a cloud session.
