# Rules for Claude working on the Lemuria Table

This file is for Claude when working on the Table's code and docs. It lives in `rpg tools`, not in the project root:
the root is the GM's working folder, and a CLAUDE.md there would become the GM's instructions.

- **Plain language.** The owner is not a developer. Explain in plain words what was done and what it means for them.
- **No spoilers.** Never open the saga folders' contents in chat (the folders in `C:\AIProjects\BarbariansOfLemuria`
  next to `rpg tools`), and never describe a saga's secrets or plans.
- **Never read `*.env` files.** They hold the owner's keys.
- **Test only on throwaway folders** (set `LEMURIA_DATA`, `LEMURIA_CAMPAIGNS` and `LEMURIA_ADDONS`), never in a real
  saga, and keep **GM voice** off so nothing plays on the owner's speakers.
- **Ask before large downloads** (Electron during `npm run dist`, uv, speech or picture add-ons, models).
- **Never edit the GM skill** (`rpg tools\GMSkill\SKILL.md`, the installed skill, or `table-app\gm-skill`) without
  the owner's go-ahead.
- **Node:** if `node`, `npm` or `npx` are not found, add `C:\Program Files\nodejs` to PATH.
- **Git:** only `table-app` is in git. Commit on a branch, and merge into `main` only when the owner says so.
- **Where things are and how to build and test:** `docs\DEVELOPING.md`.
- **What is built, decided and still open:** `docs\STATUS.md`. Old plans are in `docs\archive\` (history only).
- **Latest handoff from the last session:** `docs\HANDOFF.md` (read it before continuing that work).
