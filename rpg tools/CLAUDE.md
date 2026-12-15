# Rules for Claude working on the Lemuria Table

This file is for Claude when working on the Table's code and docs. It lives in `rpg tools`, not in the project root:
the root is the GM's working folder, and a CLAUDE.md there would become the GM's instructions.

- **Plain language.** The owner is not a developer. Explain in plain words what was done and what it means for them.
- **No spoilers.** Never open the saga folders' contents in chat (the folders in
  `C:\AIProjects\BarbariansOfLemuria\Campaigns`), and never describe a saga's secrets or plans. File names only.
- **The rulebooks in `Rules\` are copyrighted.** They are not in git. Never copy their text into the repository,
  a doc or chat; summarise in your own words.
- **Never read `*.env` files.** They hold the owner's keys.
- **Test only on throwaway folders** (set `LEMURIA_DATA`, `LEMURIA_CAMPAIGNS` and `LEMURIA_ADDONS`), never in a real
  saga, and keep **GM voice** off so nothing plays on the owner's speakers.
- **Ask before large downloads** (Electron during `npm run dist`, uv, speech or picture add-ons, models).
- **Never edit the GM skill** (anything in `rpg tools\GMSkill`: `SKILL.md`, which is the core for every game, and the
  games' packs in `systems\`; the installed skill; `table-app\gm-skill`) without the owner's go-ahead. (The rules
  quizzes in `GMSkill\quizzes` are checks, not instructions for the GM: a run's result may be added there.) The core
  replaced the single Lemuria skill on 2026-12-06, on the owner's word (`docs\archive\2026-12-07-overhaul-handoff.md`, "The switch").
- **Node:** if `node`, `npm` or `npx` are not found, add `C:\Program Files\nodejs` to PATH.
- **Git:** the whole project folder (`C:\AIProjects\BarbariansOfLemuria`) is one repository, with the sagas in it
  (`Campaigns\`, including each saga's saved evening). Its remote is the owner's private GitHub repository. So:
  - Commit on a branch, and merge into `main` only when the owner says so.
  - Add only the paths you mean (`git add -- "rpg tools\..."`). Never `git add -A`, `git add .` or `git commit -a`:
    the sagas change whenever the owner plays, and those changes are theirs to commit.
  - Never run `git clean`, `git reset --hard`, `git stash` or `git checkout -- <path>` in this folder, and never
    check out a commit from before the sagas moved into `Campaigns\`: each of these can overwrite or delete an
    evening the owner has played since the last commit.
  - When printing a diff or a status, name the path (`-- "rpg tools"`), so no saga file names or contents scroll by.
- **`Start the Table.cmd` builds and runs the code as it is checked out; the shortcut runs the last build.** While
  a work branch is checked out (and built), the owner plays on that branch. Say so plainly when handing work over. (`main` has the sagas in
  `Campaigns\` since 2026-12-06; a commit from before that, `b4a397b` or older, still has them beside `rpg tools`.)
- **Where things are and how to build and test:** `docs\DEVELOPING.md`.
- **What is built, decided and still open:** `docs\STATUS.md`. Old plans are in `docs\archive\` (history only).
- **Latest handoff from the last session:** `docs\HANDOFF.md` (read it before continuing that work).
