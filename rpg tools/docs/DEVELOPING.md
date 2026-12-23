# Developing the Lemuria Table

For a developer, or Claude in a new session. What the Table is and how it is played: `rpg tools\table-app\README.md`.
What is built and what is open: `STATUS.md` (next to this file). Rules for Claude: `rpg tools\CLAUDE.md`.
Old plans and records: `archive\` (history only).

## Where everything lives

| What | Where |
|---|---|
| Project root, the GM's working folder (and the git repository) | `C:\AIProjects\BarbariansOfLemuria`. The GM's conversations are started here, so Claude files its memory of every evening under this folder's name. It must not change. |
| The sagas (the campaigns place) | `C:\AIProjects\BarbariansOfLemuria\Campaigns\<saga>`. On a PC without a `Campaigns` folder (every installed copy so far) the sagas are subfolders of the working folder itself. |
| The owner's rulebooks | `C:\AIProjects\BarbariansOfLemuria\Rules\<game>` (PDFs, copyrighted, not in git). The GM never opens them. |
| The rulebooks as text | `Rules\.text\<game>\<book>` (made by the Table from a chosen PDF, one file per page; copyrighted, not in git, not in a Setup). The GM may read the books of the game being played, never write. |
| The program (dev tree) | `rpg tools\table-app` (TypeScript: `server\`, `web\`, `shared\`, `electron\`, `tests\`, `scripts\`) |
| The GM skill folder, source | `rpg tools\GMSkill`: `SKILL.md` (the core for every game, named `tabletop-game-master`) and `systems\<game>` (one pack per game; `systems\bol` is Lemuria) |
| The GM skill folder, build copy | `rpg tools\table-app\gm-skill` (`SKILL.md` and `systems\`; git-ignored, made by `npm run dist`) |
| The skill installed for ordinary chats | `%USERPROFILE%\.claude\skills\tabletop-game-master` (a copy of `GMSkill`'s `SKILL.md` and `systems\`; the Table never uses it. Make the copy again with `copySkill` from `scripts\skillCopy.mjs` when a merged stage has changed the skill folder) |
| Data folder (config, settings, keys, Azure usage, logs, window state, undo copies, deleted campaigns) | `%APPDATA%\Lemuria Table` |
| Which folder is the working folder | `%APPDATA%\Lemuria Table\config.json`, field `campaignsFolder` (on a new PC: `Documents\Lemuria Table`). The name is historic: it is the working folder, and the sagas are in its `Campaigns` folder when it has one. |
| The window's log | `%APPDATA%\Lemuria Table\logs\table.log` |
| Add-ons installed from the window (speech, local pictures, their models) | `%LOCALAPPDATA%\Lemuria Table\addons\<speech or pictures>` (does not exist on this PC) |
| The installed program (after Setup.exe) | `%LOCALAPPDATA%\Programs\` (the Setup is not installed on this PC) |
| This PC's hand-made speech setup | `rpg tools\table-app\speech\.venv`, voices in `speech\voices` |
| Models used by the hand-made setups | the Hugging Face cache, `%USERPROFILE%\.cache\huggingface` (Whisper; SDXL-Turbo from the removed local pictures) |
| The current Setup.exe | `C:\AIProjects\BarbariansOfLemuria\Installer\` |
| Background sounds (looped, in the program) | `rpg tools\table-app\web\public\ambience\<scene>.ogg`, makers in `CREDITS.txt` there; the scene list is `shared\ambience.ts` |
| Background sound originals (Freesound CC0 previews, not in git) | `rpg tools\ambience-downloads\<freesound id>.ogg`; loops remade with `table-app\scripts\make-ambience-loops.sh <downloads> <out>` (Git Bash, ffmpeg) |
| A saga's character voices | `cast.json` in the saga folder (never in go-back copies; the GM may not touch it) |
| Dev server config for Claude's preview | `C:\AIProjects\BarbariansOfLemuria\.claude\launch.json` (absolute paths; only on this PC, no longer in git) |

**How the program's code is laid out** (`rpg tools\table-app`):

| Folder | What is in it |
|---|---|
| `server\` | The program behind the page. At the top only what everything shares: `index.ts` and `app.ts` (the start), `table.ts` (one evening at the Table), `config.ts`, `paths.ts`, `accounts.ts`, and small helpers (`jsonFile.ts`, `envFile.ts`, `wholeFile.ts`, `instance.ts`, `logTail.ts`, `origin.ts`, `language.ts`), and `door.ts` (who may come in: the host at this PC, or a guest through Cloudflare Access, and what a guest may do), `doorTunnel.ts` (the Cloudflare Tunnel the Table runs itself), `invite.ts` ("Invite friends": a Quick Tunnel for a Table without an address of its own) and `seats.ts` (which character each guest plays, and their words that wait for the host). |
| `server\startup\` | The parts of the start, which `app.ts` ties together in the order they must happen: the folders and the lock that keeps a second Table out (`folders.ts`), pictures and voices and their add-ons (`speechAndPictures.ts`), which AI plays the GM (`gmChoice.ts`), watching the campaign's `party.md` and `world.md` (`watchFiles.ts`). |
| `server\gm\` | The Game Master and the AIs that play it: Claude (`gm.ts`, `claudeSignIn.ts`), Google (`agy.ts`, `agyGm.ts`, `acp.ts`), ChatGPT (`codex.ts`, `codexGm.ts`), what finding their programs and opening their windows share (`programs.ts`), which one (`gmProvider.ts`, `models.ts`), its instructions (`skill.ts`) and what it may touch (`permissions.ts`). |
| `server\table\` | The parts of an evening that `table.ts` uses: its start (`start.ts`), talking to the GM (`gmTalk.ts`: its replies, the players' rounds, a lost memory), the start page's lists (`startPage.ts`), voices (`voices.ts`), the words of a round (`round.ts`), dice, fights (`fight.ts`, and the board itself: `fightBoard.ts` with its parts in `fightBoard\`), pictures, going back, what the GM has not been told yet (`untold.ts`). Each part is plain functions that are handed the Table's `host` (`TableHost` in `evening.ts` and what extends it), never the Table itself. |
| `server\tools\` | The tools the GM is given: dice, fights, the Table's own tools, the file tools and the loopback MCP server for a Google or ChatGPT GM. |
| `server\saga\` | A saga's files and folders: the list of sagas, the saved evening, the party file, go-back copies, export and import, the welcome on a new PC. |
| `server\sheet\`, `server\systems\` | Reading and changing character sheets; the games' packs and `campaign.json`. |
| `server\voice\` | Speech: the local speech service, Azure voices, the voices list, each saga's cast, and what is kept out of the GM's voice. |
| `server\pictures\`, `server\rulebooks\`, `server\addons\`, `server\routes\` | The painters and the gallery; the rulebooks as text; installing speech and pictures; the web addresses and the socket. |
| `web\` | The page (Preact): `components\` (the start page's parts in `components\setup\`), `themes\`, the sounds in `public\ambience\`. |
| `shared\` | What the server and the page both use: the messages between them (`protocol.ts`) and the schemas of a pack. |
| `electron\` | The window. |
| `tests\` | One `*.test.ts` per subject; what several tests share is in `tests\helpers\`, recorded data and made-up packs in `tests\fixtures\`. |
| `scripts\` | Building, making the Setup and its checks. |
| `speech\`, `pictures-local\` | The Python helpers for local speech and local pictures. |

**Which speech and pictures setup is used:** `server\addons\locate.ts` looks first for an add-on in
`%LOCALAPPDATA%\Lemuria Table\addons\<id>\installed.json`. If there is none, it falls back to the hand-made `.venv`
in the program folder. This PC has no add-ons, so it runs speech from `table-app\speech\.venv`. The local pictures
`.venv` was removed on 2026-11-29, so local pictures are not installed on this PC.

**The three places** (`server\paths.ts`: `workFolder`, `campaigns`, `rulebooks`; decided once at start):

- The **working folder** is the GM's current folder. It is never changed by the Table.
- The **campaigns place** is `Campaigns` inside it when that is a folder (and not itself a saga), otherwise the
  working folder. A saga lying directly in the working folder while a `Campaigns` folder exists is not listed; the
  start page says so and where to move it (it travels with the list of sagas, `strays` in the `campaigns`
  message).
- The **rulebooks** are `Rules` inside the working folder, or nothing (also nothing when `Rules` is itself a saga).
  The GM is not given that folder: it gets the page folders of the books chosen for the game (below).
- `placesOf(workFolder)` gives all three; the start and the welcome both use it. In the welcome, choosing a
  project's `Campaigns` folder takes the folder around it (`server\saga\welcome.ts`), so the rulebooks and Claude's
  memory of the evenings stay in reach.

**What the GM may touch** (`server\gm\permissions.ts`, `GmAccess`): it reads and writes only inside the one saga being
played, and reads its skill (or, on the Table's own instructions, the pack of the game being played) and the page
folders of the rulebooks chosen for that game. Everything else is closed: the PDFs and other games' books, other sagas, the working folder itself,
`rpg tools`, `.git`, `.claude`, the data folder. The GM is told the saga's folder as a path from the
working folder (`Campaigns\<saga>`). Claude's automatic notes and its view of git are switched off for the GM
(`server\gm\gm.ts`); without that it would be shown the branch and the names of changed files, which are saga files.

How folder names are compared there: Windows and JavaScript do not fold letters alike (JavaScript's lower case
takes the Kelvin sign for a k; Windows keeps the two apart as different folders). So what **opens** something
(`isInside`) compares only a-z without their case and every other letter exactly, and what **closes** something
(`mayBeInside`, `mayBeNamed`) counts any folding that makes two names equal. A path with a name ending in a dot
or a space, or with a `:` after the drive, is refused outright (Windows opens those as another name). The GM can
never write `CLAUDE.md`, `.claude`, `.mcp.json`, `AGENTS.md`, `GEMINI.md`, `.agents` or `.gemini` anywhere in its
saga (`AGENT_NAMES`): files one of the AIs would take for its own instructions.

**Which AI plays the GM** (`server\gm\gmProvider.ts`): the setting `model` says it. `null` or a Claude model id is
Claude (`server\gm\gm.ts` `GmSession`, the Agent SDK on the PC's Claude sign-in). `"google"` (the usual model) or
`"google:<id>"` is Google, through Google's official **Antigravity CLI** (`agy`, on the PC's Google sign-in, so a
Google AI plan; the Gemini CLI stopped serving those plans in June 2026): `server\gm\agyGm.ts` `AgyGmSession`.
`"chatgpt"` (the usual model) or `"chatgpt:<id>"` is ChatGPT, through OpenAI's official **Codex** (`codex app-server`,
on the PC's ChatGPT sign-in, so a ChatGPT plan): `server\gm\codexGm.ts` `CodexGmSession`. All three are a `GmRunner`
(`server\gm\gm.ts`); `makeGm` in `server\startup\gmChoice.ts` picks one by `providerOf(model)`.
- `server\gm\agy.ts` finds `agy.exe`: `LEMURIA_AGY`, else absolute `PATH` entries, else the usual install places
  (Google's installer's `%LOCALAPPDATA%\agy\bin`, winget's `Links` and `Packages\Google.AntigravityCLI_*`), and last
  the `PATH` Windows has stored by now (read from the registry, `storedWindowsPath` in `server\gm\programs.ts`), so
  **Check again** finds a CLI installed after the Table started. It asks the CLI for its models (`agy models`, which
  also tells whether it is signed in) and for what is left of the plan (`agy usage --json`, shown under Accounts &
  keys), and opens its sign-in (`agy login`) or its install (`winget install --id Google.AntigravityCLI`) in a
  window of its own (`openConsole` in `programs.ts`); when that window closes, every window's Accounts & keys page
  is checked again (`thenRecheck` in `app.ts`). Only the Antigravity app (`%LOCALAPPDATA%\Programs\antigravity`)
  and no CLI is said as such. Keys that would be billed per use (`GEMINI_API_KEY`, `GOOGLE_API_KEY`, the Vertex and
  Cloud ones) are taken out of its environment.
- `AgyGmSession` runs `agy acp --stdio` (the Agent Client Protocol: JSON-RPC 2.0, one message per line,
  `server\gm\acp.ts`), one process per evening, in an **empty folder of the Table's own** per saga
  (`%APPDATA%\Lemuria Table\google-gm\<hash>`, `agyWorkFolder`), never the saga's folder: the CLI may read its
  working folder without asking. It opens or loads the conversation (`session/new`, `session/load`), hands the
  Table's note as a system-prompt addition (`_meta.antigravity.systemPrompt.append`, after `agyToolsNote`), and
  sets the mode to `default`, so every tool of its own asks first.
- The Table's tools reach it over a **loopback MCP server** (`server\tools\mcpHttp.ts`: `127.0.0.1`, a random
  port, a bearer secret made for the evening): the same `tableToolList` as Claude's plus `Read`, `Write`, `Edit`,
  `Glob` and `Grep` (`server\tools\fileTools.ts`), each through `denyReason`, so the same gate as Claude's.
- Its own tools ask by `session/request_permission`; `permissionFor` allows the Table's MCP calls and reads that
  `isPathAllowed` allows, and refuses everything else (writing, commands, the web, the browser).
- It cannot cut its memory back to a message (`rewinds: false`): going back drops the conversation, keeps the
  points, and owes a recap (`server\table\goBack.ts`). Changing to the other AI during an evening does the same
  and clears the points (`changeGm` in `server\table.ts`); the saved evening keeps which AI its conversation belongs
  to (`gmProvider` in `table-state.json`), so a resume on the other AI starts with a recap too.
- `server\gm\codex.ts` finds Codex: `LEMURIA_CODEX`, else the Table's own copy (`node_modules\@openai\codex`, only in
  the dev tree), absolute `PATH` entries (`codex.exe`, or Codex's own script beside npm's batch file: a batch file
  is never run), OpenAI's installer's `%LOCALAPPDATA%\Programs\OpenAI\Codex\bin`, npm's global folder, winget's
  `Links`, and last the stored `PATH`. Its script runs on the Table's own Node (`ELECTRON_RUN_AS_NODE` in the window).
  `codexStatus` asks `codex app-server` for the sign-in, the models and what is left of the plan (`account/read`,
  `model/list`, `account/rateLimits/read`; no model is called). Sign-in is `codex login` in a window of its own,
  the install OpenAI's own `install.ps1` in one. Keys that would bill a developer account (`OPENAI_API_KEY`,
  `CODEX_API_KEY`, `OPENAI_BASE_URL` and the like) are taken out of its environment. The ChatGPT painter uses the
  same Codex (`codexBin` in `server\startup\speechAndPictures.ts`; the painter's answer is kept 30 seconds).
- `CodexGmSession` runs `codex app-server` (one JSON message per line, as ACP but without the `jsonrpc` field:
  `acp.ts` with `jsonrpc: false`), one process per evening, in an empty folder of the Table's own per saga
  (`%APPDATA%\Lemuria Table\chatgpt-gm\<hash>`). A new conversation (`thread/start`) gets `codexToolsNote` as its base
  instructions, in place of Codex's own instructions for programming, and the Table's note as developer
  instructions. A resumed one (`thread/resume`) keeps the notes it began with, so tonight's are added as a developer
  message when they changed (`thread/inject_items`; `notes.json` in the work folder remembers which notes each
  conversation has). Its settings for the conversation switch off the owner's own MCP servers and Codex's commands,
  web search, image generation, plugins, apps, skills and memories, and add the Table's loopback MCP server with its
  tools approved; anything Codex still asks approval for is declined. A thinking effort of high or more from the
  owner's own Codex settings is turned down to medium for the table.
- It can cut its memory back (`rewinds: true`): the point to go back to is Codex's turn id, and before the next
  reply the turns after it are taken out (`thread/turns/list`, `thread/revert`); a point it does not have counts as
  a lost memory (a recap). Stop is `turn/interrupt`; a Codex that has not stopped after 20 seconds is ended.
- A Google or ChatGPT GM needs the Table's own instructions: with a skill installed for Claude the evening refuses
  to start.
- The GM menu groups the options by AI (`server\gm\models.ts`, `group` on each option); Google's and ChatGPT's parts
  say when the program is missing or signed out. Tests drive stand-ins, `tests\fixtures\fake-agy.mjs` and
  `tests\fixtures\fake-codex.mjs`. The real Codex (0.172) was driven once in a cloud session with a stand-in for
  OpenAI's model service (2026-12-15): a reply, a dice roll through the Table's tool, Stop, going back, resuming
  with the same and with new notes, a conversation it does not have.

**A saved evening whose memory is gone:** Claude keeps a conversation for a limited time (30 days unless its
settings say otherwise) and only on the PC and under the working folder where it was played. When a resume finds
it gone, the Table clears the link, tells the players once, and the GM opens with a recap from the saga's record
(`server\gm\gm.ts` `lostMemory`, `server\table\gmTalk.ts` `sendToGm`). Points to go back to start again from that reply.
Two things are **owed** to the GM until they have got through, and are sent again with the next prompt otherwise
(`movedOwed`, `recapOwed` in `server\table\evening.ts`): the line saying where the saga's folder is now (until a
whole reply; only then is `campaignPath` saved), and the request for a recap (until the GM has written anything).
A reply that fails before the GM did anything never changes which conversation the evening resumes.
The saved evening also keeps **which transcript a recap is to be made from** (`recapFrom` in `table-state.json`):
the last sitting in which something was played. A sitting that ended before the GM wrote a word does not count,
and the note is cleared once the GM has written in the new sitting. And each point to go back to keeps **the path
the GM knew then** (`campaignPath` on the checkpoint): going back to a point from before the move makes the line
about the move owed again, because the GM's memory then ends before it was told.

**Names that must not change:** `rpg tools`, `table-app`, `GMSkill`, `speech`, `pictures-local`. The shortcut,
`Start the Table.cmd`, `launch.json` and the `.venv` all hold absolute paths. The project folder itself must keep
its name and place (Claude finds the saved evenings by it), and the Table looks for the sagas in `Campaigns` and
the rulebooks in `Rules` by exactly those names.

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
   - prepare-dist fetches `tools\uv.exe` (checksum-checked) if it is missing. It empties `gm-skill\` and copies
     `..\GMSkill\SKILL.md` and the packs in `..\GMSkill\systems` into it byte for byte (`scripts\skillCopy.mjs`), and
     writes `THIRD-PARTY-NOTICES.txt`.
   - prepare-dist also stops, before the long build, when a pack in the copy is one the Table would refuse
     (`scripts\packCheck.mjs`, which reads the packs with the Table's own `server\systems\registry.ts`; Node 24 or
     later runs that TypeScript file as it is).
   - check-dist refuses the build if anything private got in (keys, settings, sagas), if a needed part is missing,
     or if a pack as it was packed cannot be used.
   - **Each build downloads Electron's packaged program again (about 110 MB).** Ask the owner before building.
   - The builder is electron-builder 27, a prerelease (`27.0.0-alpha.17`, pinned exactly in `package.json`), since
     version 2.2.0: version 26 brought 17 known weaknesses (`npm audit`) that only 27 is free of. 27 wants the file
     list under `fileOptions:` in `electron-builder.yml` (`npx electron-builder migrate-schema --dry-run` says what
     else a newer one would change). `publish: null` there keeps it from writing an updater file: the Table has no
     automatic updates. `overrides` in `package.json` pin three packages to their fixed versions (`node-gyp`, under
     the builder; `node-html-parser`, under the Preact plugin of the page's build; `semver` everywhere, since the
     builder asks for 7.7, which an advisory of 2026-12-16 counts as weak: a pin under the builder alone was undone
     by npm's next install and refused by `npm ci`). It also builds on Linux (a cloud session) without Wine; only
     `claude.exe` is then missing, as npm installs Windows' packages only on Windows, so check-dist refuses such a
     build.
   - Newer npm (from 11.17; the owner's PC has 11.20, with Node 26) runs a package's install script only where
     `allowScripts` in `package.json` allows it, and otherwise skips it with a warning. On 2026-12-16 it skipped
     esbuild's, and the Setup still built and passed its check.
3. electron-builder writes `dist-installer\The Table Setup <version>.exe` (before 2.0.0: "The Lemuria Table Setup"; the
   shortcut is "The Table"; `productName` and `appId` stayed, so a new Setup installs over an old one). The last step,
   `scripts\copy-setup.mjs`, copies it into `C:\AIProjects\BarbariansOfLemuria\Installer\`, removes older Setup
   versions there and clears the build leftovers in `dist-installer\` (about 800 MB). If that step is missing from
   the `dist` script, do the same by hand.

The installed copy leaves out the Table's own copy of Codex (`node_modules\@openai`, about 500 MB); see
`electron-builder.yml`. There ChatGPT (pictures and GM) uses a Codex installed on the PC: Accounts & keys installs it
with OpenAI's own installer.
Uninstalling keeps sagas, settings and keys, and asks whether to remove speech and pictures.

## The GM skill and the games' packs

**One skill folder, `rpg tools\GMSkill`.** `table-app\gm-skill` is only its build copy for Setup.exe; the Table
looks in `GMSkill` first and uses `gm-skill` only where `GMSkill` does not exist (the installed program).

**A pack is one game** (`GMSkill\systems\<name>`, the name in small letters: `bol`). It has two halves:

- `system.json`, for the Table: the game's name, its version, what it calls things (`words`: a campaign is a
  "saga", a character a "hero"), which of its files the GM is handed at the start (`prose.start`, `rules.md`
  first), how its character sheets are read (`sheet`, below), what its dice are (`dice`, below) and what its fights are (`scene`, below). Its `format` is 8 since the city sounds (4: fights from the pack, 5: looks, 6: Fate's late follow-ups and tag options, 7: Shadowrun's limits, penalties and paid Push the Limit, 8: the sounds a game offers);
  a pack of an older format is refused as made for an older Table. It is read strictly (`shared\system.ts`): an entry the Table does not know refuses the whole pack, so a
  pack made for a later Table is never half understood.
- The `.md` files, for the GM: the rules in the pack author's own words. `table.md` is different: it holds the
  three passages the Table puts into its own notes for the GM (`## Your rolls`, `## The players' rolls`,
  `## Fights`), because how a roll or a fight shows on screen differs from game to game.

The packs are read fresh whenever they are asked for (`server\systems\registry.ts`), so a corrected pack needs no
restart: the start page asks again when its window is come back to, and on its **Look again** button (shown only
while something on the page is wrong). A pack with a mistake is refused whole, in one plain sentence that the start page shows; its campaigns
cannot be started and every other game goes on working.

**A campaign says which game it is** in `campaign.json` in its folder (`server\systems\campaignFile.ts`):
`{ "system": "bol" }`, optionally `"language": "German"`. It is written once, when a campaign is made. A folder
without the file is from before the packs and is Barbarians of Lemuria; nothing is ever written into such a folder.
A file that is there and cannot be read never counts as any game: the campaign is listed with the reason and
cannot be started. The GM may read the file and never write it, going back leaves it alone, and it travels with
the saga in exports.

**Where the GM's instructions come from** (`server\gm\skill.ts`, `findGmSkill`) depends on what `GMSkill\SKILL.md` is:

- **The core for every game** (named `tabletop-game-master`), which it is since the switch on 2026-12-06: the Table
  hands the GM the core and the pack's start files as text, at the end of its notes. Claude's installed skills are
  switched off for the GM (`skills: []`, no Skill tool), so the GM and the screen always go by the same pack, and
  the read-only folder the GM gets besides the saga is that one pack.
- **The single Lemuria skill** (its first lines name it `barbarians-of-lemuria-dungeon-master`): how it was until
  the switch, and how a skill folder from before it is still played (an old backup, or `LEMURIA_SKILL` pointing at
  one). The GM loads the skill installed for Claude; when that is not installed, the Table hands it the text of the
  folder's own copy. The Table's notes for the GM are then word for word what they were before the packs
  (`tests\tableNoteGolden.test.ts` holds them), only that their Lemuria words now come from the pack.

**The switch from the single skill to the core was made on 2026-12-06, on the owner's word**, after they had been
shown the core, the Lemuria pack and `docs\skill-split.md` (every passage that was reworded, before and after).
`SKILL.new.md` replaced `SKILL.md` (the single skill's text stays in git, commit `b4a397b`); the folder was
installed for ordinary chats as `%USERPROFILE%\.claude\skills\tabletop-game-master`; the old installed skill was
removed (it was the same text as that commit, byte for byte). The plugin copy of the old skill in the Claude app is
the owner's to remove.

**The split is checked by a program** (`scripts\check-skill-split.mjs`, also a test; it reads the single skill from
git, and the test is skipped only where git cannot give that text):
every sentence, bullet, table row and code line of the single skill is in exactly one new file, word for word
(in the core "Hero" reads "character"), except the passages listed with their reason in
`scripts\skill-split-exceptions.json`. A passage is looked for among the new files' own passages, never as a piece
of a longer one. `--notes` writes `docs\skill-split.md` from that list, and only when nothing is wrong. The check
stays in force after the switch, so a later edit cannot quietly drop a rule: a passage that is reworded on purpose is
added to the exceptions with its reason, and `--notes` is run again.

**Sheets from the pack** (`sheet` in `system.json`; `shared\sheet.ts` has the schema and the types,
`server\sheet\lines.ts`, `read.ts` and `edit.ts` do the work). `party.md` stays the sheet: plain `Key: value` lines
under a `## Name (player: X)` heading, which the GM edits. The pack says which of those lines mean what:

```json
"sheet": {
  "trackers": [ { "id": "lifeblood", "line": "Lifeblood", "kind": "pool", "short": "LB", "onBox": true, "lowest": "-max", "lowAt": 0.34 } ],
  "ratings":  [ { "id": "attributes", "line": "Attributes", "show": "signed" }, { "id": "careers", "line": "Careers", "split": "list" } ],
  "lists":    ["Boons", "Flaws", "Weapons", "Languages"],
  "statusWords": ["lifeblood", "hero point", "hero points", "LB", "HP"]
}
```

- **Trackers** are the live numbers, shown in the pack's order. Five kinds (boxes in two ways), each with one written form:

  | kind | written in party.md | a click |
  | --- | --- | --- |
  | `pool` | `Lifeblood: 13/15` (current/maximum, words may follow) | one step; `lowest` (a number, or `"-max"`), `highest` (above the written maximum, as Hero Points 99) |
  | `counter` | `Fate Points: 3 (refresh 3)` (one whole number, then free text; `bracket: "refresh"` shows the second number beside it) | one step; `lowest` (0 without it), `highest` |
  | `boxes`, `mode: "count"` | `Physical: 2/11` (filled/size) | fill or clear one box; `group` draws the boxes in groups (no pips above 60 boxes), `penalty: { name, every }` works out minus 1 per `every` filled boxes, added up per name |
  | `boxes`, `mode: "ticked"` | `Stress: [x][ ][ ]` (1 to 24 boxes) | tick or clear one box; `values: "position"` prints 1, 2, 3 on them |
  | `slots` | `Consequences: Mild (2): Twisted Ankle; Moderate (4): -` (one per `;`, `Name (value, restriction): text`, a trailing `[1]` is a count, `mark: "recovering"` marks a slot that ends with `(recovering)`) | none: the GM keeps them |
  | `tags` | `Aspects: Disgraced Inspector; Owes the Wrong People [1]` (one per `;`, a line may be repeated) | none |

  `onBox: true` (needs `short`) puts a tracker on the closed player box; `optional: true` is for a line only some
  characters have (without it a missing line shows a dash); `gmKept: true` shows a number without buttons.
- **Ratings** are groups of named numbers (`show: "signed"` prints +2; `split: "list"` reads one per comma or
  semicolon, and a line without either word by word; `decimals: true` reads 1.5). The dice still look for the groups `attributes`, `combat` and `careers`
  by id (stage 2b makes the rolls the pack's too).
- **Lists** are lines shown as bullet lists: one thing per semicolon when one stands outside round brackets,
  otherwise one per comma outside round brackets (`rope (tarred; 30 paces), hook` is two things). Every other line
  is shown as written.
- **`statusWords`** keep a status line out of the GM's voice ("Lifeblood 13/15" beside one number pair). Without
  it: the names of the trackers written as a pair, and their labels of two letters or more.

How it is read: a key is words of letters (of any alphabet), `/` or `-` with one space between them, the first
with a capital letter, and it must match the pack's `line` exactly. Two or more spaces, or a tab, before another
`Key: ` start a new pair on the same line (so a key never has two spaces in a row); inside a slots or tags line only
a line the pack names does. For a pool, a counter, boxes and ratings the last line with the key decides; slots,
tags and lists gather every line. **Limits bind clicks only, never reading:** a number written above its limit is
shown as written, and a click neither pushes it further nor pulls it back. A line that is not in its kind's form
is shown as written and left to the GM: a counter that goes on as another number (`Nuyen: 12,500¥`, `12'500`,
`3-4`, `3 - 4`, `1.5`), a pair whose second number does without a space (`950/1,500`, `7/9.5`), or a number of more than twelve
digits (it could not be counted exactly). Every line the pack does not name is shown, as often as it is written. A pool's first number may
have a minus, also the real minus sign. A byte order mark at the start of the file is no part of its first line.
A click changes only the characters
of that number or that one box (`changeTracker`): line ends, a BOM and everything else on the line stay byte for
byte, and what was written is read back before it counts. The page sends
`{ type: "tracker", laneId, tracker: <id>, change: { step: 1 | -1 } | { tick: <box from 0>, on } }`; the GM is told
with the next round under the key `hero:<name>:<id>`, so **a tracker's `id` must never change once a pack is
played** (saved evenings name it).

The heading: the text before `(player: X)` is the character's title, text after it is a description shown on the
sheet. The short name is the title up to " of " (for every game, until a pack needs otherwise).

A mistake in a pack's `sheet` refuses the pack with one plain sentence that names the entry (`mistake()` in
`server\systems\registry.ts`; the wordings are in `shared\sheet.ts` and pinned in `tests\sheetSchema.test.ts`).

Lemuria is held to what the old, fixed reader made of its sheets: `tests\lemuriaGolden.test.ts` reads the record
in `tests\fixtures\lemuria-sheets.golden.json` (numbers, sheet window and the whole file after every click) and
lists the few differences that are meant. More meant differences are not in that record, because none of its
sheets has the case (a list with commas and a semicolon inside a bracket is shown thing by thing, a line written
twice is shown twice, and others): the last test of that file pins each, and `archive\2026-12-07-overhaul-handoff.md` lists them. A made-up game with every kind of tracker is in
`tests\fixtures\packs\tales` (never put it into `GMSkill\systems`); `tests\talesTable.test.ts` plays it on the whole
Table. To see it on screen, copy the packs folder and `SKILL.md` to a throwaway skill folder, add the `tales`
folder to its `systems`, point `LEMURIA_SKILL` there and start a campaign whose `campaign.json` says
`{ "system": "tales" }`.

**Dice from the pack** (`dice` in `system.json`, format 3; `shared\dice.ts` has the schema and the types,
`server\tools\diceEngines.ts` the three kinds of dice, `server\tools\dice.ts` the players' rolls and the GM's dice
tool, `web\dice.ts` and `web\components\DiceTray.tsx` (the tray), `LaneDice.tsx` and `LaneRolls.tsx` (a player's
dice and waiting rolls in the box), `RollCard.tsx` what is drawn). The Table no longer knows
what a "Task Roll" is: the pack lists its rolls, and the dice tray, the roll cards, the lines the GM reads
(`[Table dice: ...]`) and the GM's own dice tool are made from that list. The Table only rolls and shows. It never
compares a roll with a target: the GM reads the result.

A roll has an `id` (what a dice button asks for), a `name` (on screen and in what the GM reads), and an `engine`:

- `sum`: dice added up. `dice` is `{ count, sides }`, with `keep: "highest" | "lowest"` (and `keepCount`) or
  `halved: true` (a d3 from a d6). `extra` gives the player more dice for a better or worse chance (Lemuria's
  bonus and penalty dice, with the game's words for them). `marks` are the special results (every counting die at
  its highest face, or at 1) with the text the players read.
- `fate`: `dice: { count: 4 }` dice of plus, blank and minus, added to a number. If the pack has a `ladder`, the
  total is named with its word ("+3 (Great)").
- `pool`: many dice, each at `hit` or above is a hit. `dice` is `{ sides, hit, max }`, with `hits` for other words
  than "hit, hits" and `glitch: "ones"` to flag more than half ones (and "critical" when there is no hit too).
  `limit` lets the player cap the hits, `explode` lets them roll every highest face again; each has the name it
  goes by in the tray.

A `sum` or `fate` roll may have a `modifier`: the range of the number a player may add. A pool's number is how many
dice are rolled, up to `dice.max`; its `modifier` (stage 5) is dice added or taken off that, and the dice rolled are
attribute + skill + modifier, at least one. The main roll may have `adds`, the numbers of the sheet that may
be added (for a pool: that make up its size), as rows in the tray: one group of the sheet's `ratings`
(`{ "from": ["skills"], "names": ["Skill"] }`), any of one group with any of another (two names), or only the pairs
listed (`pairs`, one row). A group named there must be in the pack's `sheet.ratings` and hold whole numbers.
A pair's `note` ("Lift/Carry") stands only in the tray's button title, never in the roll's label: the GM reads the
two names alone ("Test: Body + Willpower"), so the note text is the pack's to word and no code depends on it.

What does not fit together is refused when the pack is read, in one plain sentence: `adds` on another roll than the
main one, `adds` on a sum or fate roll without a `modifier`, extra dice on a roll that keeps its highest or lowest or
is halved, more than ten dice with the extra ones, a roll called `gm`.

The first roll without a `group` is the main roll: the Roll button on a player's box makes it. Rolls with the same
`group` stand in one row of the tray under that name, each as a small button (`button`). `kind` says which rolls
belong together (Lemuria's four damage dice are all "damage").

`gm.examples` is one line that is put into the description of the GM's dice tool as written, so the GM knows how
to ask for this game's rolls. In a game that only has `sum` rolls the tool takes what it always took (count, sides,
keep, modifier, and `task` if `gm.task` describes it). A game with Fate dice or a pool gets a `mode` setting
(`"fate"`, `"pool"`), and for a pool `limit` and `explode`.

Format 8 (city sounds) added `"sounds"`: the background sounds a game offers, ids of `shared\ambience.ts`, in the order the
GM and the Scene list show them; without it, the old fourteen.

What Shadowrun asked for (stage 5, all optional, format 7; `tests\shadowrunDice.test.ts` tries each with the
made-up game):

- `modifier.penalties`: penalty names of the sheet's count boxes (`penalty.name`). The Table reads their sum off
  the character's sheet itself when the roll is made and adds it (never from the browser); the request's `modifier`
  is only the player's own number (a pool: the dice they add or take off, a smartlink, cover). The label names both
  apart: "Test: Agility + Pistols, wounds -1, dice +2, limit Physical 7" (a sum or fate dice: "Nerve Roll: Boat
  Handling, hurt -2, +3"). The tray shows the sheet's penalty in a row of its own, following the sheet, with a
  Waive switch for damage resistance: the request then carries `waived: true`, nothing is taken off, and the label
  says "wounds waived" (only when the sheet has a penalty to waive). The waiver and the player's own dice stay set
  until the round is sent. A name no count boxes give is refused.
  `"modifier": { "min": -20, "max": 20, "penalties": ["Wounds"] }`
- `limit.from`: a group of the sheet's ratings of whole numbers. The tray offers its values as buttons ("Physical 7"),
  beside the stepper and None. The request carries the name (`limitUse`), the Table reads the number off the
  sheet, and the label says "limit Physical 7". A stepped limit stays as before (in the text when it takes hits away).
  A limit chosen from the sheet follows the sheet in the tray: its number is the sheet's as it stands, and a limit
  no longer on the sheet is let go (no limit), so the tray never sends a name the Table would refuse.
  `"limit": { "name": "Limit", "max": 20, "from": "limits" }`
- `explode.pays`, `explode.dice`, `explode.noLimit`: a paid explode (Push the Limit before the roll). The cost is
  taken from the sheet when the roll is made, on the same path as a paid follow-up (only between the GM's turns,
  the careful edit, the line about changes made on screen); if it cannot be paid nothing is rolled. `dice:
  "trackerMax"` adds that tracker's maximum (a pool's second number, read from the sheet) in dice; with them a pool
  may have shrunk to nothing. `noLimit` ignores a limit set with it. The roll carries `paid` and `since` itself: it
  cannot be taken back, and going back in time to before the payment takes the roll away (`unpaidAgain` gives
  null). The tray shows the cost; while the sheet cannot pay the switch is drawn off and is not sent (the
  player's choice comes back with the Edge). The switch goes off again only once a roll paid for from that box has
  come back from the Table; a refused roll (the GM busy) leaves it on. A second press while a paid roll is on its
  way is held for a few seconds, so nothing is paid twice.
  `"explode": { "name": "Push the Limit", "pays": { "tracker": "edge", "once": true }, "dice": "trackerMax", "noLimit": true }`

Beside a pool, the tray's other rolls are made without a number (a pool's size is no modifier). The GM's tool
refuses what a kind of dice does not have (a modifier or other sides for a pool, `keep` for Fate dice) instead of
dropping it.

Two short examples (Lemuria's whole list is in `GMSkill\systems\bol\system.json`, the made-up game's in
`tests\fixtures\packs\tales\system.json`):

```json
{ "id": "task", "name": "Task Roll", "engine": "sum", "dice": { "count": 2, "sides": 6 },
  "extra": { "max": 3, "bonus": "bonus", "penalty": "penalty" }, "modifier": { "min": -10, "max": 15 },
  "marks": [{ "when": "highest", "text": "Natural 12 – always succeeds", "tone": "good" }],
  "adds": [{ "from": ["attributes", "careers"], "names": ["Attribute", "Career"] }] }

{ "id": "trouble", "name": "Trouble Roll", "engine": "pool", "dice": { "sides": 6, "hit": 5, "max": 30, "glitch": "ones" },
  "limit": { "name": "Limit", "max": 12 }, "explode": { "name": "Lucky Sixes" },
  "adds": [{ "from": ["traits", "skills"], "names": ["Trait", "Skill"] }] }
```

What holds Lemuria still: three records made with the old code before it was changed, which the new code must
match. `tests\fixtures\lemuria-dice.golden.json` (292 player rolls, 80 GM rolls, the tool, the lines of a round, an
evening; `lemuriaDiceGolden.test.ts`), `lemuria-rollcards.golden.json` and `lemuria-tray.golden.json` (the markup of
roll cards and of the tray, byte for byte). A roll now also carries `roll`, the id of the pack's roll it was made
with; an evening saved before that is still read.

Limits: a roll never has more than 100 dice on the table (`MAX_DICE`), a pool's rerolled dice counted; a pack has at
most 12 rolls. A roll takes only the settings its kind has (a Fate roll with bonus dice is refused, not rolled).

**Follow-ups** (`dice.after`; `followUp` in `server\tools\dice.ts`, `onRollAfter` in `server\table\dice.ts`):
what a player may do to a roll after seeing it, while it still waits in their box. Each has an `id`, a `name` (on
its button and in what the GM reads), the rolls it may follow (`on`), and what it `does`:

- `"add"`: its `amount` is added to the total of a `sum` or `fate` roll (an invoke for +2).
- `"reroll"`: fate dice are all rolled again; what was added before stays added.
- `"rerollMisses"`: a pool's dice that are no hits are rolled again, once; the limit still caps, a glitch stays.
- `"pushAfter"`: the paying tracker's maximum in more dice; only those roll their highest face again; the limit is
  lifted; a glitch stays (a critical one turns plain once there is a hit). Needs `pays` from a pool.
- `"closeCall"`: a glitch is taken away, a critical one becomes a plain one. Only on a pool that can glitch, and
  offered (and taken) only when the roll glitched. Needs `pays`.

`times` says how often one roll can have it (1 when left out; a roll never has more than six follow-ups). `pays`
names a tracker of the sheet (a counter or a pool the players may click) and an `amount` (1 when left out).
`"once": true` (stage 5): a roll that was paid from that tracker once, when it was made or after, takes no other
payment from it (Shadowrun's one point of Edge per test). The Table checks it (`onceBarred`), and the window hides
what it bars:

```json
{ "id": "invoke", "name": "Invoke", "on": ["action"], "does": "add", "amount": 2, "times": 4, "pays": { "tracker": "fatePoints" } }
```

A press on the button sends `{ type: "rollAfter", laneId, rollId, after }`. The Table first takes the cost from that
character's line in `party.md` (the same careful edit as a click on the number, and like it only between the GM's
turns). If it cannot (no character, no such line, the number at its lowest), nothing is rolled and the player is
told. The roll is changed in place: its text tells the whole story ("..., Invoke +2 = +5 (Superb)"), and `after`
holds the step and the roll as it stood before, step inside step. The GM reads the roll with the round, and of
the payment in the line about changes made on screen.

A roll that was paid for cannot be taken back with its ✕. `dice.takeBack: false` makes every waiting roll stand.
When the table goes back in time, `party.md` is as it was at that point, so what was paid after it is back on the
sheet: such steps are taken off the roll again (`unpaidAgain`; each paid step remembers the newest point there was
when it was paid). A payment made before that point stays, and so does its step; if the round that carried
such a roll is undone, the roll waits in its box again.

**A follow-up that may come late** (`"late": true`, format 6): the roll stays in the player's box after it went to
the GM with a round (marked `sent`), so the players can answer what the GM said about it (Fate: the GM names the
opposition, then the players invoke). Only late follow-ups are offered on such a roll and it cannot be taken back.
If one is taken, the roll goes to the GM again with the next round, marked "changed since you read it"; untouched,
it is gone with the next round. A round sent at once for one player (the box's own send button or a spoken send,
`sendRound` with `only: true`) leaves the other players' read rolls waiting, so they can still answer; a full
round closes them. At most 72 rolls wait in an evening (`MAX_PENDING`). Going back in time puts it back as it stood
at that point.

**A follow-up paid from a tag on the scene** (`"pays": { "tag": "aspect" }`): the kind must carry a count. The
player picks which tag pays (`rollAfter` carries `tag: { target, text }`), one is taken off its count, and the
roll says which (`Free invoke "Fog Thick as Wool" +2`), with the change in the GM's line about the screen. A tag the players do
not see never pays. `tests\lateFollowUps.test.ts` tries both with the made-up game.

**Not built yet for dice:** a follow-up on
plain dice other than adding a number (a reroll of a `sum`), a follow-up
the Game Master makes, dice of several
sizes in one roll, and a pool whose hit number the player sets.

**Scenes from the pack** (`scene` in `system.json`, format 4; `shared\scene.ts` has the schema, the types and the
small helpers both sides use; `server\table\fightBoard.ts` keeps the board, `server\tools\fightTools.ts` builds the GM's
three tools from the pack, `web\fight.ts` and `web\components\FightPanel.tsx` draw it). A fight is a scene of the
game: who is in it, what is counted on them, who acts when, and what lies on the scene. A pack without `scene`
has no fight overview and the GM gets no fight tools. The parts:

- `words`: the panel's title (`"Fight"`), and one opponent in one small word and in the plural (`"foe"`,
  `"foes"`). The plural names the list in the GM's tools (`foes`, `add_foes`, `remove_foes`), the single word names
  one entry of an update (`foe`).
- `tracks`: what can be counted on an opponent. Each has an `id`, a `name`, a `kind` (`count` for a group counted
  by heads, `pool` for a number that goes down, `boxes` for boxes that fill up, `ticked` for boxes ticked one by
  one), a `max`, and `changes`: the words
  the GM uses to change it (`{ "arg": "damage", "by": -1 }`), each with what the GM reads about it (`says`).
  A `ticked` track (format 6; Fate's stress and consequences) has at most 12 boxes, each its own button with its
  number on it: its place from 1, or the pack's `values` (`[2, 4, 6]`). The GM ticks one with
  `{ opponent, box }` (counted from 1), a player with a click on the box; all boxes ticked takes nobody out. The
  GM reads `Stress [ ][x][ ]` or `Consequences 2[x] 4[ ] 6[ ]` (`tests\tickedTracks.test.ts`).
- `kinds`: the kinds of opponents, each with the tracks it has (none is allowed: a thing that is only there).
- `order`: `{ "kind": "list" }` (a list of names, the turn goes down it) or
  `{ "kind": "score", "name": "Tempo", "drop": 10, "max": 40 }`: everyone has a score that can change at any
  moment, the highest who has not acted goes next, "next pass" takes `drop` off everyone, "new round" sets everyone
  to zero and waits for new scores, and one name can be marked to go first. Those at zero stay listed.
- `tags`: kinds of short texts that lie on someone or something. Each kind says how long a text may be (`length`,
  at most 60), how many one owner may have (`per`), who can own one (`owners`: `fighter`, `zone`, `scene`), the
  GM's words for putting one on and taking it off (`on`, `off`, `text`, `start`), the ones offered in the player's
  list (`offered`), whether the players' boxes show it (`onBox`), whether it carries a count (`counts`) and
  whether the GM may hide one from the players (`hide`). Since format 6 a count may say what a new tag starts with
  (`start`; a tag an opponent brings into the fight gets it too) and that a tag is taken off when its count is used
up (`gone`, which needs a `start`), and a kind may be one only the GM
  gives (`gmGives`: no button to add one or to raise its count, nothing shown until one is there; a player can
  still use it up or take it off). Fate's boosts are all three (`tests\tagOptions.test.ts`). Where several kinds can lie in the same
  place, the GM reads the kind beside all but the first ("Off Balance [boost] ×1"). Tags on heroes and companions, on zones and on the scene
  belong to the scene, not the fight: they stay when a fight ends, until the GM clears them (`gm.clear`).
- `counters`: numbers of the scene (`{ "id": "alarm", "name": "Alarm", "max": 6 }`). One marked `gmKept` is shown
  to the players only when the GM reveals it.
- `zones: true`: each participant can stand in a named zone, shown beside the name. `sides: true`: an opponent
  entry can be an ally or belong to a player (`side`, `owner`). `sceneFirst: true` shows what lies on the scene
  (its counters and tags) above the opponents instead of below them, and the panel may then take 60 % of the
  pictures column instead of 45 % (`is-tall` in `web\fight.css`).
- `gm`: the words the GM reads on the three tools (`start`, `update`, `end`) and on a few of their entries.
  The tools' names stay `start_fight`, `update_fight` and `end_fight` in every game.

The schema refuses a pack whose tool words would collide ("the tool word X is used twice"), `count` or `amount` as
the word for one opponent (they stand beside it in a change), a word every object already has (`constructor`), a
kind with a track that is not listed, a track no kind uses, and zone tags without zones.

By score: only those in the scene (an opponent, or someone of the party) can have a score, under the name they are
known by; equal scores act in the order they were last given; a step that already moves the turn (a new pass, a
new round, new scores, the turn-holder leaving) is not followed by `next_turn` in the same call; and a round the
players began with the button waits for its scores (`fresh` on the fight) and is not begun a second time.

What the players see goes through one door, `forPlayers` in `fightBoard\board.ts`: hidden tags and GM-kept counters that
are not revealed are taken out there, for the first picture of an evening and for every change after it. For a
player a hidden tag is not there: it is not counted against what they may add, a click cannot touch it, and adding
the same words puts the player's own tag beside it, as with any other words (so a guess is never answered). When
the GM shows the hidden one, it takes the place of the player's.

`fight.json` in the saga's folder has `"format": 2`. A file from before (Lemuria's, with `foes` and
`heroConditions`) is read as it is and written in the new form at the next change. **This goes one way:** a build
from before stage 2c does not read the new file (it sets it aside as broken and starts without a fight).

Lemuria's scene is held to a record made with the code before this stage
(`tests\fixtures\lemuria-fight.golden.json`, 70 steps of a fight, the three tools as the GM sees them, the panel
as drawn; `tests\lemuriaFightGolden.test.ts`). `tests\helpers\lemuriaFight.ts` lets the older fight tests speak the old
shapes. The made-up game (`tests\fixtures\packs\tales`) uses every part (`tests\talesScene.test.ts`).

**The campaign's `world.md`** (`server\saga\worldFile.ts`): a file of that name in the campaign folder is sent to the
page with the evening and whenever it changes (the same watcher as `party.md`), and the top bar gets a **World**
button that shows it. It is for what every player may know (Fate: the world the group made, its issues, faces and
places); a pack's prose tells the GM to write it. At most 60,000 characters are shown.

**Not built yet for scenes:** a track of a hero shown in the panel (heroes' numbers stay on their sheets and boxes), and
moving between zones by a click (the GM sets zones).

**Not built yet (noted for the packs that need them):** a number that overflows into another track, a character's
own shift of a penalty, a split rule per list, ratings with a note of their own (a skill's specialisation), labels
on tags, players editing slots, a rigger's drones, and the short-name rule as a pack setting.

**Looks** (`shared\looks.ts` lists them; `web\themes\<look>.css` fills them in; `web\look.ts` puts one on the
page). Nothing in `web\styles.css` has a colour or a typeface of its own: every one is a role (`--ground-1`,
`--accent`, `--paper-ink`, `--font-story`, about sixty of them), and a look is one file that gives each role a
value. `tests\looks.test.ts` holds that: every look fills in the same roles, the page uses no role a look lacks and
no colour outside a look. There are three: `torchlit` (the look the Table always had, value for value, and the look
of a page that names none), `lantern` and `neon`. To add one: a line in `shared\looks.ts` and a file in
`web\themes`, imported in `web\main.tsx` beside the others.

**Which look a page has.** A pack's `system.json` (format 5) may have a `look` part: `theme` (one of the looks),
`badge` (a short name for the campaign's card and the top bar: "Lemuria"), `about` and `dice` (a sentence about the
game and its dice in a few words, for the step where a game is chosen and for Help) and `pictures` (the style line
put in front of every picture; a campaign's own `looks.json` may still name another). A pack without it has
torchlit, its name as its badge and the old sword-and-sorcery picture line. A campaign may choose another look:
`"look"` in its `campaign.json` (`campaignLook`, `setCampaignLook` in `server\systems\campaignFile.ts`; the page
sends `setCampaignLook`, `Table.chooseLook` checks the folder against the list of campaigns and writes it). A look
this Table does not know counts as none. During an evening the server sends `look`; between evenings it is in the
list of campaigns. Going back in time does not touch it (it is not part of an evening's state).

**The game's own words on the page.** The evening message carries `game` (name, badge, the words for a character,
several characters and a campaign); `web\words.ts` (`gameWords`) hands them to the components. Sentences the Table
says outside a game (the start page, import and export, the welcome) say "campaign" and "character" and
name no game. Names on disk did not change: the data folder is still `Lemuria Table`, a campaign file still ends
in `.lemuria`.

**A campaign file** (`server\saga\sagaTransfer.ts`) is a zip with `lemuria-saga.json`: `format`, `saga`, `exported`,
`app`, and since 2.0.0 `system`, `game` and `pack` (the pack's version). Lemuria's stays `format: 1` (a Table from
before 2.0.0 reads only that); other games are `format: 2`. Import refuses a file whose game this Table does not
have or whose `pack` is newer than this Table's (`gameMissing`). A file without `system` is an old Lemuria one.
**Versions**: `VERSION` (`server\config.ts`, from `package.json`) and each pack's `version` go to the page;
`web\versions.ts` makes the line on the start page and under Help.

The word for a character without a usable handle in a picture
("hero number 2") is the pack's `words.character`. What the GM's tools say about the players' characters (the
picture tools, `describe_hero`, `draw_inventory`, the map, the fight tools and the board the GM reads, "Heroes: ...")
takes `words.character` and `characters` too (stage 5; Lemuria's is "hero", so its text is unchanged). Tool and
argument names (`describe_hero`, `heroes`, the token kind `hero`) stay as they are.

**The start page** (`web\components\SetupScreen.tsx` with its parts in `web\components\setup\`: the top bar, a
campaign's card, the import card, who sits down, the new campaign's steps; the rules of what may be started in
`web\setupRules.ts`):
a card for each campaign (badge and look of its game, its characters, when it was last played: `played` in the
list of campaigns is the newer of `chronicle.md` and the saved evening), with Resume, New evening and Export on
the card and Look and Delete behind its menu. New evening opens "Who is playing tonight?". New campaign has three
steps: its name, its rule system (`startEvening` carries `system`; a pack that is unknown or broken is refused and
nothing is created), who is playing (characters may be brought along only from a campaign of the same game).

**The top bar and the tray.** Mic, GM voice and Sound with its scene stay in the bar; voices, voice speed, sound
volume, picture source, the model and the campaign's look are behind Settings; Keys and How to play behind Help
(`web\components\OptionsBar.tsx`). The guide (`web\guide.ts`) names no game in its body; a short part at its top
is made from the packs' `about`, `dice` and words. The dice tray opens beside the player's box (`TrayBeside` in
`web\components\LaneDice.tsx`: fixed beside the box in a wide window, inside the box under 60rem; Esc or a press
elsewhere closes it).

**A crowded box** (a game that puts many numbers on it; `isCrowded` in `web\sheet.ts`, the class `is-many`): the
name shares its line with the dice button and the tags, the numbers get one line below, rolls that wait a line of
their own, and the −/+ of a number sit under it and show under the mouse or the keyboard's focus. Lemuria's box is
not crowded and is laid out as before.

**Not built yet for looks:** choosing the look while creating a campaign (it is on the card's menu and in Settings
afterwards), corners that differ by look, typefaces of their own for lantern and neon (all three use fonts every
Windows has, so nothing is downloaded or licensed), paper sets for drawn pictures and map figures by look, per-game
options on the new-campaign step.

**A pack may name its rulebooks** in `books.json` (`shared\books.ts`, read by `server\systems\registry.ts`; a
mistake in it refuses the whole pack, like any other mistake):

```json
{ "format": 1, "books": [ { "id": "core", "title": "...", "edition": "...", "printing": "one line that tells the owner which file is the right one",
    "filePages": 234, "pages": [ { "file": 3, "printed": 1 } ] } ] }
```

`filePages` is the PDF's number of pages: a file with another number is another printing and is refused, because
the pack's page references would not match. `pages` maps the PDF's pages to printed page numbers in runs: from PDF
page `file` on, the printed number counts up from `printed` (`null`: no printed numbers from there on). Check the
numbers against the book before writing them (page labels in the PDF, or the number printed on a few pages).

**The Rulebooks page** (`server\rulebooks\rulebooks.ts`, `server\rulebooks\pdfText.ts`, `web\components\RulebooksPanel.tsx`): the owner
says which PDF in `Rules` is which book; the choice is kept in this PC's `settings.json` (`books`), never in the
pack or a saga. The Table reads the PDF in the program itself (the `unpdf` package, which carries PDF.js; nothing is
installed and nothing leaves the PC) and writes `Rules\.text\<game>\<book>\p0067.txt` (printed page 67) or
`pdf-0001.txt` (a page without a printed number), each starting with a line that names the book and the page, and
`copy.json`, the Table's stamp (the source file, its size and date, and the book's page count and page numbering as
the pack gave them). It is made anew when the PDF, or the book's page count or page numbering in the pack, changed
(looked at when the Table starts and whenever the page is opened; a change of only the title or edition does not
make it anew). Refused: a file outside `Rules`, a wrong number of pages, a scan (fewer than a third of the pages
have text), a PDF that cannot be read.

How a copy is made and kept safe (all in `Rulebooks`, one thing at a time through one queue: reading a book,
putting its pages in place, taking a book away):

- The new pages are written to `<book>.new` beside the copy in use. The copy in use is then moved to `<book>.old`,
  the new one moved into its place, and `<book>.old` removed. When the second move fails the old copy is moved back.
  A folder another program holds for a moment (a virus scanner) is tried again a few times.
- **Not under a running evening.** While an evening is played (or the welcome is not finished) choosing a book and
  taking one away are refused, and opening the page shows the books as they are without looking at the files
  again. `blocked` in the deps (an evening only) is asked again right before the pages change places (and before a
  book is taken away): reading takes seconds, and an evening may have begun meanwhile. Its GM keeps the pages it
  was given. A choice overtaken like that is answered with a sentence of its own and said at the table too,
  where it is kept in the evening's record (`Outcome.overtaken`, `tell` in `answerRulebooks`, `Table.note`).
- **The choice is kept right before the pages change places**, and only when `save` says the settings file was
  written. A choice that cannot be kept changes nothing and says so. When the pages then cannot be put in place,
  this book's entry goes back to what it was at once, in the same turn: a choice is never held while the Table
  waits to try a held folder again. An undo that the settings file refuses stays owed and is tried again at the
  next step; when it cannot be made at all, the answer says that the new file now stands.
- **Only the Table's own folders are ever emptied:** one that carries the stamp, or holds nothing. The stamp is
  removed last, so a removal that stops half way leaves a folder still known as the Table's. What a reading that
  was cut off left behind (`.new`, `.old`) is cleared at the next reading and when the book is taken away.
- **One look at a time** (`refresh`): a second caller gets the look that is under way. A file that cannot be the
  book is not read again until it, or the pack's numbers for the book, change; choosing it always reads it. The
  page is answered at once, with the books being read marked, and again when every reading is done, also one
  that another window asked for (`idle`).
- A stamp that is not whole counts as no stamp: the copy is made again.

**What the GM gets:** at the start of an evening the page folders of the books that are ready for that game, as
read-only folders (`Table`, `books` in its deps; `Rulebooks.ready`), and one more numbered rule in the Table's
notes that names each book and its folder and says how pages are named (`booksRule` in `server\table\round.ts`). With no
book ready the notes are exactly what they were. A book that is chosen but not at hand (there is no up-to-date
text copy of it) is said in one notice when the evening starts (`booksNotAtHand` in the Table's deps, `notAtHandNote`);
nothing is waited for there. A search without a folder, or one that names a folder around a book's
pages, is refused with a sentence that names a rulebook's folder too when books are at hand (`searchNeedsFolder`
in `server\gm\permissions.ts`). **Never copy a page's text into the repository, a doc or chat.**

**Each pack has a rules quiz** (`GMSkill\quizzes\<name>.md`): questions with answers checked against the rulebook,
in our own words, with printed page numbers and a pass mark. It is not part of the pack: the GM is never handed it
and the Setup does not carry it. Run it after changing a pack's rules: start a Table on throwaway folders with an
empty `Rules` folder and `LEMURIA_SKILL` set to a skill folder that holds the core as `SKILL.md`, send the
questions as one out-of-character message in a new evening, compare with the written answers, and add the result
to the table at the end of the quiz file.

**Never edit the skill or a pack without the owner's go-ahead.** To try a changed skill, copy the folder somewhere
else and point `LEMURIA_SKILL` at the copy (below).

## Environment variables

| Variable | What it does |
|---|---|
| `LEMURIA_DATA` | Use another data folder instead of `%APPDATA%\Lemuria Table` |
| `LEMURIA_CAMPAIGNS` | Use another working folder, with the sagas in it or in its `Campaigns` folder (the welcome screen is then skipped) |
| `LEMURIA_ADDONS` | Use another add-ons folder instead of `%LOCALAPPDATA%\Lemuria Table\addons` |
| `LEMURIA_WELCOME=1` | Show the welcome screen on this PC, for testing (only when `LEMURIA_CAMPAIGNS` is not set) |
| `LEMURIA_SKILL` | Use another GM skill folder (a `SKILL.md` and `systems\`) instead of `rpg tools\GMSkill`, to try a changed skill or pack on throwaway folders |
| `LEMURIA_TRACE=1` | Print into the black window, with every reply, which tools, skills and commands the GM is really offered |
| `LEMURIA_AGY` | Use this `agy.exe` (Google's Antigravity CLI) for a Google GM instead of looking for it |
| `LEMURIA_CODEX` | Use this Codex (`codex.exe`, or Codex's `codex.js`) for ChatGPT, as GM and painter, instead of looking for it |

See `server\paths.ts` and `server\saga\welcome.ts`.

## Testing safely

- `LEMURIA_CAMPAIGNS` names the working folder. To test the layout of this PC, make `Campaigns\<saga>\party.md`
  (and `Rules\`) inside it; without a `Campaigns` folder the sagas are its own subfolders.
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
- `speech\smoke.py` checks a running speech service end to end without a microphone: it has the service speak a
  German and an English line, sends both back to be transcribed, and prints the transcripts and timings.

## Git

The whole project folder is one repository (remote: the owner's private GitHub repository). It holds the program,
the docs, the GM skill and the sagas in `Campaigns\`; the rulebooks, the installer, keys and build output are
ignored (`.gitignore` in the project root). Work on a branch; merge into `main` only when the owner says so. The
handling rules (what never to run in this folder, and why) are in `rpg tools\CLAUDE.md`.

The Table makes no backups of its own (removed on 2026-12-24, on the owner's word): GitHub is the copy, so what is
not committed and pushed exists only on this PC.
