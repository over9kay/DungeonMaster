# Handoff: the overhaul to several games, stage 0 (2026-12-06)

For the next Claude session. Read `rpg tools\CLAUDE.md` first (rules, and the git rules are new), then this, then
`STATUS.md` (what is built, what is open) and `DEVELOPING.md` (where things are, how to build and test). The owner is
not a developer: explain in plain words.

## The big picture

The owner wants one Game Master for several games: Barbarians of Lemuria, Fate Core and Shadowrun 5. The plan is a
Claude Doc, https://claude.ai/artifact/Q8fhnZZC6fNSNKWP6kVZVo, with mockups at
https://claude.ai/artifact/FrgLmVuT768DCMWKKwtvFx. The owner approved all of it on 2026-12-06 ("build the whole
plan"), which means every stage, with the plan's recommendation for each of its twelve decisions.

It is built in this order, each stage on its own branch with its own pull request, each branch started from the one
before it, and **merged only when the owner says so**:

| Stage | What | State |
|---|---|---|
| 0 | The Table finds the sagas again, backups hold them, lost memory is recovered | built and pushed; open its pull request if there is none yet |
| 1 | Rule systems as packs; Lemuria is the first pack; the skill is split into a core and a Lemuria pack | next |
| 6 | Rulebooks screen, a text copy of the books, lookups | |
| 2 | General sheets, dice and scenes (three pull requests) | |
| 3 | The screen follows the game: colours, looks, the system step, a neutral name | |
| 4 | Fate Core pack | |
| 5 | Shadowrun 5 pack at starter depth | |
| 7 | Setup and second PC | |

What still needs the owner's word before it happens: merging any pull request; the new core skill and the Lemuria
pack replacing the current skill (show them first, stage 1); downloading new background sounds (stage 5); the 110 MB
Electron download for a new Setup (stage 7).

## Stage 0: what changed

Branch `claude/stage-0-find-sagas`. The owner had moved the sagas into `Campaigns\` and put rulebooks into `Rules\`.
The Table used one folder for three jobs (the GM's working folder, the place where the sagas are, everything the GM
may read), so it listed no sagas any more, and its backups were empty.

- **Three places** (`server\paths.ts`): the working folder stays what it was, so Claude still finds the saved
  evenings. The sagas are looked for in `Campaigns` inside it when that folder exists, otherwise in the working
  folder as before (every other PC). The rulebooks are `Rules` inside it.
- **The GM's reach** (`server\permissions.ts`, `GmAccess`): only the saga being played (read and write), its skill
  and the rulebooks (read). No other saga, nothing else in the project.
- **Saved evenings from before the move** are told once where the folder went (`server\table.ts`, `movedLine`);
  the saved evening remembers the path the GM was last told (`campaignPath` in `table-state.json`).
- **Lost memory** (`server\gm.ts` `lostMemory`, `server\table.ts` `sendToGm`): when Claude no longer has the
  conversation of a saved evening, the Table clears the link, shows one notice and has the GM open with a recap.
  The same happens in the middle of an evening; the players' round is then sent again after the recap.
- **Backups** (`server\backup.ts`): read the campaigns place; hold the whole project's history as
  `code\project.bundle`; make no file at all when no sagas are found, so an empty backup can never push a good
  one out.
- **Strays:** a saga lying directly in the working folder while `Campaigns` exists is named on the start page with
  where to move it (`Table.straySagas`, sent as `strays` with every list of sagas), and backups pack it too.
- **For the GM, Claude's automatic notes and its view of git are off** (`server\gm.ts`, `settings`). Tried live:
  without this, the GM was shown the branch, the names of changed files (saga files) and the developer sessions'
  memory index, because the working folder is also the repository.
- **Git:** the saga move is its own commit (148 files renamed, none changed). `.claude\launch.json` is no longer in
  git (it stays on this PC; a copy is beside Claude's memory files).

## How it was checked

- Type check clean, all tests pass (see `STATUS.md` for the count), `npm run build` passes.
- Live, on throwaway folders, with the real Claude: a new evening in a `Campaigns` layout; an evening whose memory
  was removed (notice, recap, go-back points start again); an evening started with the old program in the old
  layout, then moved into `Campaigns` and resumed with the new program (it remembered its first scene, used the
  new path, and was told of the move once).
- An independent review by five reviewers, each finding checked by a skeptic. It found nothing serious; what it
  did find was fixed and has a test each (see below). A second pass then checked the fixes themselves.

## What the review changed

- **The GM's gate** (`server\permissions.ts`): look-alike letters no longer open a twin folder; names ending in a
  dot or a space and `name:stream` spellings are refused; the GM cannot write `CLAUDE.md`, `.claude` or
  `.mcp.json` into its saga. See "How folder names are compared" in `DEVELOPING.md`.
- **Lost memory and the move** (`server\table.ts`, `server\gm.ts`): the line about the moved folder and the
  request for a recap are owed until they got through (a limit or a network error in between no longer swallows
  them); a failed start never replaces the evening's conversation with an empty one; a failure to delete the
  go-back copies no longer stops the recap.
- **Strays** are a standing line on the start page (they were a one-time notice) and are in every backup.
- **The welcome** takes the project folder when its `Campaigns` folder is chosen.
- **`Rules` that is itself a saga** is never opened as rulebooks.
- **The second pass** (four reviewers, four skeptics, over the fixes themselves) found nothing serious either.
  What it led to: a stray saga is packed into its own folder of the backup
  (`sagas\outside the campaigns folder`), so a stray with the name of a listed saga can never be mixed into it,
  and the start page says "a second folder" for such a twin instead of advising to move it in on top; the saved
  evening remembers which transcript a recap is made from (`recapFrom`), so a sitting that broke off before a
  word does not hide the evening that was played; going back to a point from before the move tells the GM of
  the move again (`campaignPath` on each point); a reply the players stopped before the GM did anything keeps
  the evening's conversation; a search that names the working folder or the sagas' folder is told which folder
  to name; a search can no longer be pointed at `undone.md` itself; the welcome takes the project folder also
  when its `Campaigns` folder does not exist yet, and leaves a working folder that is itself called `Campaigns`
  alone when it is only looked for again.
- **A known limit, accepted:** a search over the whole saga can still show lines of `undone.md` among its
  results (the table note tells the GM to ignore that file). Closing it would mean filtering search results.
- **Left for later, on purpose:** telling the GM that rulebooks exist and narrowing them to the game being played
  (stages 1 and 6; the PDFs cannot be read by the GM on this PC anyway); showing the result of the closing backup
  at the next start (it is in the log).

## Things to know before going on

- **`Start the Table.cmd` builds and runs the checked-out code; the shortcut runs the last build** (`build\`,
  `dist\`). The stage branch is checked out and was built on 2026-12-06, so both run stage 0, and that is what the
  owner plays on. After changing code, run `npm run build`, or the shortcut still runs the older build. Do not
  check out `main` until the stage-0 pull request is merged: `main` still has the sagas beside `rpg tools`, and
  a checkout would move them back out of `Campaigns\`.
- **Never judge the Table's real settings from inside a Claude session in the desktop app.** The session sees a
  private, stale copy of `%APPDATA%\Lemuria Table`. The owner's real backups are in
  `Documents\Lemuria Table Backups`.
- **A test Table needs its own backup folder** (see "Testing safely" in `DEVELOPING.md`).
- **Backups are about 190 MB each now** (was about 95), because the project's history holds the sagas' pictures.
- **Claude's 30 days** were left alone; the recap is the way out. Lengthening them would mean changing the owner's
  own Claude settings.
- The rulebooks are readable by the GM as a whole folder for now. Narrowing that to the books of the game being
  played, and telling the GM about them, comes with stages 1 and 6.
- Heredocs in the Bash tool halve backslashes. Write Windows paths in tests with the Edit tool.

## Still open from before the overhaul

- The Setup.exe in `Installer\` is from 2026-11-29: it has neither the compact player boxes nor anything of the
  overhaul. A new one is part of stage 7 (ask before the 110 MB download).
- The older open items are in `STATUS.md`.
