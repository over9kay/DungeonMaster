# The Lemuria Table: status

Last updated 2026-12-15. Built features come from the git log and the records in `archive\`.

**The overhaul to several games (2026-12-06 to 12-07) is finished and merged:** the Table runs Barbarians of Lemuria,
Fate Core and Shadowrun 5 from one GM skill plus a pack per game. The plan, its twelve decisions and the mockups are a
Claude Doc: https://claude.ai/artifact/Q8fhnZZC6fNSNKWP6kVZVo (mockups:
https://claude.ai/artifact/FrgLmVuT768DCMWKKwtvFx). It was built stage by stage (0, 1, 6, 2, 3, 4, 5, 7), each on its
own branch and pull request, merged on the owner's word; the record is `archive\2026-12-07-overhaul-handoff.md`.

## What is built

| Date | Feature |
|---|---|
| 2026-11-25 | The Table: chat with the GM over the Claude Agent SDK, rounds for 1 to 6 players at one keyboard, live character sheets, per-saga folders, resume and transcripts, dice tool, the GM kept to the campaigns folder |
| 2026-11-26 | Local speech: Whisper listening (hold a number key, Space for everyone), Piper narrator voices, speed slider |
| 2026-11-26 | Pictures from Cloudflare's free tier, hero looks and portraits, prompts saved next to each picture |
| 2026-11-26 | Maps drawn exactly by the Table (rooms, doors, figures, objects), redrawn in place |
| 2026-11-26 | Delete a saga (moved aside, never lost), Enter sends the round, local pictures on this PC (SDXL-Turbo) and the Pictures switch |
| 2026-11-26 | Voices menu (Listen, Use), choice of the GM's Claude model, Azure online narrator voices on the free tier |
| 2026-11-26 | Scenes in pieces for the painter, fine pictures, inventory sheets, ChatGPT (Codex) as a painter, picture history, the GM's own drawings, Accounts & keys |
| 2026-11-26 | Three areas side by side with draggable dividers, Keys button, Quit button, the GM pictures new things unasked |
| 2026-11-27 | The Everyone frame across the bottom |
| 2026-11-28 | Go back to any earlier message (chat, GM memory and files), with an `undone.md` log |
| 2026-11-28 | The GM plays from the backup copy of its skill when the skill is not installed |
| 2026-11-28 | Program and data separated: settings, keys, undo copies and deleted campaigns in `%APPDATA%\Lemuria Table` |
| 2026-11-28 | The Table in its own window (Electron), one Table at a time, log file |
| 2026-11-28 | Speech and local pictures installed and removed from Accounts & keys (add-ons via uv) |
| 2026-11-28 | Welcome on a new PC (campaigns folder, Claude sign-in, add-ons) and a repair screen when the campaigns folder is gone |
| 2026-11-28 | Setup.exe (per-user, one click, own icon); uninstall keeps sagas, settings and keys and asks about add-ons |
| 2026-11-28 | Licences shown before each add-on install, third-party notices, Help → Copy log, How to play guide |
| 2026-11-28 | Saga Export and Import (`.lemuria` file; Replace it or Keep both); a saga resumed on another PC starts with a recap |
| 2026-11-28 | Speech downloads the big recognition model only on a PC with an NVIDIA card |
| 2026-11-29 | Tidy-up: old plans archived, docs rewritten, extra voices and local pictures removed from this PC (branch `tidy-and-shrink`) |
| 2026-11-29 | Automatic backups when the Table closes (sagas, code history, GM skill, docs, settings without keys), at most hourly, 20 kept plus one per month; Back up now (branch `backups`) |
| 2026-11-29 | Code tidy-up: big files split, shared helpers, no change in behaviour (branch `code-tidy`) |
| 2026-11-29 | Dice everyone can see (GM rolls in the story, a dice tray on every player box), the fight overview, secret GM rolls, take back a roll, modifiers from the hero sheet (branch `dice-and-fights`) |
| 2026-11-29 | Character voices: the people of the story speak in their own Azure voices, chosen automatically and changeable per saga; Grant (Microsoft preview voice) as German storyteller narrator (branch `character-voices`) |
| 2026-11-29 | Background sound: 14 looping scenes (Freesound CC0), set by the GM with `set_sound` or by the players, crossfaded, quieter while the GM speaks or a player talks; own on/off and volume per window (branch `background-sound`) |
| 2026-12-01 | Compact player boxes: LB and HP beside the name (−/+ show on mouse-over), dice, conditions and waiting rolls on one line ("+N" unfolds earlier rolls), the name opens the sheet (no Sheet button), a one-line text box that grows while typed in, the box of a player who holds their talk key scrolls into view. About 105 px per box, five players fit at 850 px window height (branch `compact-player-lanes`, merged into `main` 2026-12-05) |
| 2026-12-06 | Overhaul stage 0 (branch `claude\stage-0-find-sagas`): the sagas live in `Campaigns\` and the rulebooks in `Rules\` inside the working folder; the GM reads and writes only the saga being played and reads the rulebooks; a saved evening whose Claude memory is gone opens with a recap instead of failing; backups read the new place, hold the whole project's history and are not made when no sagas are found; a saga left outside `Campaigns\` is named on the start page; Claude's automatic notes and git view are off for the GM |
| 2026-12-06 | Overhaul stage 1 (branch `claude/stage-1-rule-packs`): each game is a pack (`GMSkill\systems\<game>`); Lemuria is the first, `bol`. A campaign says which game it is in `campaign.json` (none: Lemuria; unreadable: not played). The Table's notes for the GM take the game's words and its dice and fight passages from the pack. The GM skill is split into a core for every game and the Lemuria pack, proved by a program to have lost nothing; the core replaced the single skill on 2026-12-06, on the owner's word (`SKILL.md` is the core now; it is installed for ordinary chats as `tabletop-game-master`, and the old installed skill was removed). The start page shows a campaign or a pack that cannot be used, with the reason. Backups and the Setup take the whole skill folder |
| 2026-12-06 | Overhaul stage 6 (branch `claude/stage-6-rulebooks`): a **Rulebooks** page on the start page. The owner says which PDF in `Rules` is which book of a game's pack (`books.json` in the pack names each book, its edition and how its PDF pages map to printed pages; Lemuria's Mythic+ book is the first). The Table reads the PDF itself and keeps its text page by page in `Rules\.text\<game>\<book>`; the GM gets only the chosen books of the game being played, is told how the pages are named, and names the page when it rules from the book. Another printing, a scan or an unreadable file is refused with the reason. Nothing is installed and nothing leaves the PC |
| 2026-12-06 | Overhaul stage 3 (branch `claude/stage-3-screen`): **the screen follows the game.** Every colour and typeface of the page is a role, filled in by one of three looks (torchlit, which is the look it always had; lantern; neon). A pack's `system.json` (now format 5) names its look, a badge, a sentence about the game and its dice, and its picture style; a campaign may choose another look. The window is called "The Table". The start page shows campaigns as cards (game, characters, last played; Resume, New evening, Export; Look and Delete behind a menu) and a new campaign takes three steps: name, rule system, who is playing. Settings and Help in the top bar; the dice tray opens beside the box. Sentences outside a game name no game. |
| 2026-12-06 | Overhaul stage 2c (branch `claude/stage-2c-scenes`): **fights come from the game's pack.** A pack's `system.json` (now format 4) has a `scene` part: the kinds of opponents and what is counted on them, the order of action (a list, or scores with passes), kinds of tags (with counts, on fighters, zones or the scene, some hidden from the players), scene counters and zones. The fight panel, the strip of a narrow window (it now opens into the whole panel), the boxes and the GM's three fight tools are made from it. Lemuria's fight is held to a record of 70 steps made with the code before. `fight.json` has a format number; old files are read as they are. |
| 2026-12-06 | Overhaul, follow-up rolls (branch `claude/stage-2b-followups`): **a roll can be changed after it is seen, where the game allows it.** A pack may name follow-ups (add a number as for an invoke, roll Fate dice again, roll a pool's misses again) and what each costs on the character sheet. The buttons stand on the waiting roll; the Table takes the cost from the sheet, refuses if it cannot be paid, and gives it back if the table goes back in time. Lemuria has none and is unchanged. |
| 2026-12-06 | Overhaul stage 2b (branch `claude/stage-2b-dice`): **dice come from the game's pack.** A pack's `system.json` (now format 3) lists the game's rolls, each of one of three kinds: dice added up (Lemuria), Fate dice with a ladder of words, or a pool of dice whose hits are counted (with a limit, dice rolled again and a glitch flagged). The dice tray, the roll cards, what the GM reads and the GM's own dice tool are made from that list. Lemuria's pack says what the Table used to have built in, and Lemuria looks and plays as before. A made-up test game with a pool and Fate dice is in the tests. Rerolls and invokes come next, fights for other games with 2c. |
| 2026-12-06 | Overhaul stage 2a (branch `claude/stage-2a-sheets`): **character sheets and live numbers come from the game's pack.** A pack's `system.json` (now format 2) says which lines of a sheet are live numbers (five kinds: a pool such as Lifeblood 13/15, a counter, boxes counted or ticked, slots, tags), which are groups of named numbers and which are lists. The Table reads `party.md` with that, shows the numbers on the player boxes and the sheet, and a click changes one number or one box and nothing else. Lemuria's pack says what the Table used to have built in, and Lemuria looks and plays as before. A made-up test game with every kind of number is in the tests. Dice and fights for other games come with 2b and 2c. |
| 2026-12-06 | Overhaul stage 4 (merged as pull request 11 on the owner's word): **Fate Core joins the Table.** A new campaign can be a Fate game: its pack (format 6) has the lantern look, Fate dice, invokes on a roll (paid with a fate point or a free invoke of an aspect on the screen, also after the GM has read the roll), stress and consequences as boxes to tick, aspects and boosts on the scene, zones and characters. The GM uses English game terms and asks once whether a German-speaking group wants the German book's terms. A World button shows the campaign's `world.md`. The Fate rules quiz passed 16 of 16. |
| 2026-12-06 | Overhaul stage 5 (merged as pull request 12 on the owner's word): **Shadowrun joins the Table.** A new campaign can be a Shadowrun, Fifth Edition game at starter depth (the Alphaware box's rules plus the core book's defences, teamwork and grunts): neon look, dice pools with hits on 5 and 6, glitches, the limit picked from the runner's sheet, the wound modifier filled in by the Table, Edge (Push the Limit before or after, Second Chance, Close Call, one per roll), Physical and Stun monitors, initiative passes, grunts by Professional Rating, a hidden Overwatch Score. Five original sample runners. The Shadowrun rules quiz passed 16 of 16. |
| 2026-12-06 | City sounds (merged as pull request 13): **thirteen new background sounds for Shadowrun** (city street, city at night, rain on a city street, bar, outside a nightclub, factory, abandoned building, office, server room, parking garage, underpass, sirens, gunfight; Freesound CC0). A pack names the sounds its game offers (format 8); Lemuria and Fate keep the old fourteen. |
| 2026-12-06 | Overhaul stage 7 (merged as pull request 14 on the owner's word, with the city sounds' pull request 13): **The Table 2.0.0**. The window, shortcut and Setup are called "The Table"; the new Setup installs over the old one. The start page and Help show the program's and each game's version. A campaign file names its game and rules version and is refused, in a plain sentence, on a PC that lacks the game or has older rules; files of games other than Lemuria are format 2, which an older Table refuses. Tried with the real Setup over the 1.0.0 one. |
| 2026-12-07 | Shadowrun full depth (merged, pull request 15; Setup 2.1.0 carries it): the Shadowrun pack 2.0.0 covers the whole Core Rulebook; Run & Gun, Street Grimoire and Run Faster are optional rules chosen at session zero; three more books on the Rulebooks page. Rules quiz 31 of 32 with the real Game Master. |
| 2026-12-08 | **The fight gets its own tab.** While a fight is on, the pictures column has two tabs: the fight, which now gets the whole height so every opponent shows, and the map and pictures. A fight that starts opens on the fight tab; a map or picture that comes in during the fight marks the map tab "new" instead of taking the fight away. Outside a fight the column is as before. |
| 2026-12-15 | **Google can play the Game Master** (pull request 18, merged). The GM menu under Settings has a part per AI: Claude's models, and Google's Gemini models once Google's Antigravity CLI (`agy`) is installed and signed in on the PC (a Google AI plan; the Gemini CLI no longer serves those plans). Accounts & keys has a Google line with a sign-in button. The AI can be changed during an evening (the new one opens with a recap). When Claude's limit is reached, the notice points to the Google option. Tested against a stand-in CLI only, not the real `agy`. |
| 2026-12-15 | Code tidy-up, no change in behaviour: the server's files sorted into folders by topic (`server\gm`, `saga`, `voice`, `rulebooks`, `table`, `pictures`), the tests' helpers in `tests\helpers`, one helper for writing a file whole, a short `HANDOFF.md` (the overhaul's long one is in `archive\`), and GitHub runs the type check and the tests on Windows for every pull request |
| 2026-12-15 | The two longest files split, no change in behaviour: `server\table.ts` keeps the Table and what the windows send it, with the start of an evening, talking to the GM, the start page's lists and voices in files of their own in `server\table`; the fight board is seven parts in `server\table\fightBoard`. And the −/+ beside a player's numbers can now be reached with Tab and by a tap, not only with the mouse |
| 2026-12-15 | Docs brought up to date: the player's guide (`table-app\README.md`) now covers dice, fights, background sound and the looks and names all three packs; the version numbers and the Setup's name follow 2.1.0; open items that were done are gone from this file |
| 2026-12-15 | **The Table 2.2.0: ChatGPT can play the Game Master** too. The GM menu has a ChatGPT part once OpenAI's Codex is installed and signed in with a ChatGPT account (the owner's own plan, never a developer key). It gets the same notes and tools as Claude, cuts its memory back when the table goes back (as Claude does), and keeps its conversation across restarts. Accounts & keys: the ChatGPT line says whether Codex is installed and signed in, shows what is left of the plan, and has **Install Codex** and **Sign in to ChatGPT**; the ChatGPT painter uses whichever Codex is on the PC, so an installed copy can paint with ChatGPT too. When Claude's limit is reached, the notice names each other AI that can play on. |
| 2026-12-15 | 2.2.0, Google: **Check again** finds a CLI installed after the Table started (winget's places, and the `PATH` Windows has stored by now); **Install the Antigravity CLI** (winget) beside the sign-in; the page checks again by itself when such a window closes; the Google line shows how much of the plan is left and when it is full again |
| 2026-12-15 | 2.2.0, housekeeping: all tests pass on Linux too; the start of the program (`server\app.ts`), the start page and the dice tray split into parts; the Setup's build tools have no known weaknesses (electron-builder 27, and `semver` pinned after an advisory of 2026-12-16); Accounts & keys no longer calls Claude ready on a PC where no one is signed in to Claude |
| 2026-12-16 | **The door for friends (not in a Setup yet, shut unless set up):** friends can open the running Table from their own browser through a Cloudflare Tunnel on this PC, behind Cloudflare Access. The Table still listens on this PC only and checks Access's signed pass on every request itself (`server\door.ts`). Who comes through the door is a **guest**: sees the evening, types, rolls, changes the live numbers and the fight board; cannot start or end an evening, go back, stop the GM, open Settings' choices, Accounts & keys, campaigns, rulebooks or add-ons, bring a campaign in or out, or quit. A guest's page has no voice and no microphone. The door is described by `door.json` in the data folder (`hostname`, `team`, `aud`); without it nothing changes. With `"tunnel": "<name>"` there as well, the Table starts that Cloudflare Tunnel itself (`cloudflared tunnel run <name>`, `server\doorTunnel.ts`) and ends it when the Table closes, so the door is open exactly while the Table runs; a tunnel that ends by itself is started again after a minute. |
| 2026-12-16 | **Guests: one character each, and a phone layout (not in a Setup yet):** a guest first chooses whom they play ("Who are you playing?"; a character another guest plays is not offered, and "Change character" gives it back). From then on their page has one box to play in, their own; the other characters show name and numbers only, and the Table refuses a guest's dice, numbers or words for any other character (`server\seats.ts`, `server\routes\socket.ts`). What a guest sends goes into that character's box on the host's screen and to the GM when the host sends the round; with *send immediately* on it goes at once. The host's boxes show who plays whom. Other guests see a name (the part of the email before the @), never the address. On a phone the story is on top and the guest's own box sits above the Send button; the page follows the browser's real height. |
| 2026-12-16 | **Guests hear the GM's voice; the host can take a seat back (not in a Setup yet):** a guest's page has a **GM voice** button (no microphone). The sound is made on the host's PC as before; a guest's page may ask only for sentences the voice really said, in the voice they were said in (`server\voice\said.ts`, checked in `routes\speech.ts`), and each sentence is made once for all screens, so guests cost no extra online-voice letters. On a phone the first press on the button lets the page make sound. On the host's screen the guest's name on a character's box is a button: pressing it takes the character back, and the guest can choose again. |
| 2026-12-17 | **Invite friends (not in a Setup yet):** any Table without an address of its own has an **Invite friends** button. The host types the friends' email addresses and starts the invitation; the Table runs Cloudflare's tunnel program as a Quick Tunnel (`cloudflared tunnel --url … --allowed-mail …`, no Cloudflare account, no domain; needs cloudflared 2026.9.2 or newer, with an Install button through winget) and shows the link to send. Cloudflare mails each listed friend a code; whoever gets through says a name and is a guest like any other (one character, the phone layout, the GM's voice). The address is new at every start and ends with the invitation or the Table. Only plain addresses are taken (no `*@…`), the list is remembered in `settings.json`, and a Table with `door.json` does not offer the button (`server\invite.ts`). |
| 2026-12-17 | **The Table 2.3.0** carries the door for friends, one character per guest, the phone layout, guests hearing the GM, and Invite friends. Invite friends' tunnel now gets a settings file of its own (`invite-tunnel.yml` in the data folder, passed with `--config`): the first real try on the owner's PC showed that cloudflared otherwise reads `.cloudflared\config.yml`, whose rules (for the owner's named tunnel) answered every other address with 404. |
| 2026-12-24 | **No more backups:** on the owner's word the Table makes no backups any more (none when it closes, no Back up now button in Accounts & keys, no `backupFolder` in `config.json`). The project is on GitHub; what has not been committed and pushed is not kept anywhere else. |

## Decisions in force

- **$0.** No paid services. Cloudflare and Azure are used on their free tiers only.
- **Speech runs on the PC itself** (Whisper and Piper). Azure voices are an optional extra.
- **The GM runs on the PC's own Claude sign-in** (the claude.ai login of Claude Code / the Claude app), never an API
  key. Each PC's own plan and limits apply.
- **Google as GM runs on the PC's own Google sign-in** through Google's official Antigravity CLI (decided
  2026-12-15, the owner has Google AI Plus), never an API key; billed keys are kept from the CLI. The unmodified CLI
  is run as a tool from the Table, as Google's terms allow; its sign-in is never read or reused by the Table.
- **ChatGPT as GM runs on the PC's own ChatGPT sign-in** through OpenAI's official Codex (`codex app-server`; added
  2026-12-15 on the owner's request), never an API key; billed keys are kept from Codex. The Table only starts the
  unmodified program; Codex's sign-in is never read or reused by the Table.
- **No publishing** (decided 2026-11-28). The Table is only for this PC and a friend's PC, installed with Setup.exe.
  The sharing plans in `archive\` (approval request, open source, GitHub Releases, signing) are dropped.
- **The standard Piper voices stay** (`de_DE-karlsson-low`, `en_GB-alan-medium`), although their licence terms are
  unclear. The window shows the terms before an install.
- **Local pictures removed from this PC** on 2026-11-29 (the hand-made `pictures-local\.venv`, about 4.9 GB). They can
  be installed again from Accounts & keys.
- **Seven extra Piper voices removed from this PC** on 2026-11-29. Only the two standard voices stay.
- **The Table's own copy of Codex stays** in the dev tree (the ChatGPT painter and GM). The installed copy does not
  include it (about 500 MB); there a Codex installed on the PC is used, and Accounts & keys installs one.
- **The GM skill is never edited without the owner's go-ahead.** Since stage 1 that covers the whole folder
  `rpg tools\GMSkill`: the core (`SKILL.md`) and the games' packs.
- **The Table plays on the core and the game's pack since 2026-12-06.** The owner had been shown both (Claude Doc
  https://claude.ai/artifact/BjAgAc6NrwiHfUSCXHUZpa) and said "replace the old skill". The single Lemuria skill's
  text stays in git (commit `b4a397b`). What was done: `archive\2026-12-07-overhaul-handoff.md`, "The switch".
- **The GM reads a rulebook only as the Table's own text copy of a book the owner chose** (stage 6). It is never
  given the `Rules` folder or a PDF, and never the books of another game. The text copy is the owner's copyrighted
  book: it stays in `Rules\.text` on this PC, and is not in git and not in a Setup.
- **A campaign's game is never guessed.** No `campaign.json` means Barbarians of Lemuria (every saga from before the
  packs); a `campaign.json` that cannot be read means the campaign is not played until it is put right.
- **The German narrator is Grant** (`de-DE-Grant:MAI-Voice-2.1-Flash`, chosen 2026-11-29). He is a Microsoft *preview*
  voice: if Microsoft withdraws him, the local voice speaks and another narrator can be picked in Voices.
- **Background sounds are Freesound CC0 only**, so they may ship inside the Setup. Who made each one is in
  `table-app\web\public\ambience\CREDITS.txt`. The downloaded originals (previews) are in `rpg tools\ambience-downloads`;
  `table-app\scripts\make-ambience-loops.sh` remakes the loops from them (needs ffmpeg).

## What was verified

- **Automated tests:** 750 tests passed on 2026-11-28 (`npx vitest run`).
- **Program and data separation:** the real Table was started on the new code on 2026-11-28. It copied the data into
  `%APPDATA%\Lemuria Table` and listed the campaigns as before.
- **Setup.exe on this PC (2026-11-28):** a silent install with no admin prompt, the welcome on throwaway folders, a
  real GM turn, an update over the existing copy, and an uninstall. The owner's data and sagas were untouched.
- **Real speech install from the window (2026-11-28):** run without a graphics card (CPU only) to mimic the friend's
  PC. It passed. It found that the big recognition model needs an NVIDIA card, which is now fixed.
- **Saga Export and Import (2026-11-28):** built with independent review and attack checks. The fixes cover crafted
  or broken files, size limits, and unfinished imports. Checked by automated tests and review; no real two-PC round
  trip yet.
- **The Setup of 2026-11-28 (23:53)** matched the code at that time.
- **Automated tests:** 1007 tests passed on 2026-11-29 on branch `background-sound`.
- **Compact player boxes (2026-12-05):** typecheck, 1007 tests and `npm run build` passed on branch
  `compact-player-lanes`. The layout was checked in a throwaway five-hero saga at 1400×850 and 900×800 (rolling,
  unfolding earlier rolls, taking a roll back, the −/+ on mouse-over). The talk key scrolling a box into view was not
  tried (the mic was off).
- **Stage 0 of the overhaul (2026-12-06):** type check, 1095 tests and `npm run build` passed on branch
  `claude/stage-0-find-sagas`. Tried live on throwaway folders with the real Claude (see `archive\2026-12-07-overhaul-handoff.md`), and gone
  over twice by independent reviewers whose findings were each checked by a skeptic.
- **Stage 1 of the overhaul (2026-12-06):** type check, 1147 tests and `npm run build` passed on branch
  `claude/stage-1-rule-packs`. A program proves the skill was split without loss (490 passages, 31 listed
  rewordings). Tried live on throwaway folders with the real Claude: a new evening on the new core and Lemuria pack,
  and an evening begun on the single skill and resumed on the new one (see `archive\2026-12-07-overhaul-handoff.md`). The Lemuria rules quiz
  (`GMSkill\quizzes\bol.md`, 16 questions checked against the rulebook) was answered 16 of 16 from the pack alone,
  with no rulebook in reach. Gone over twice by independent reviewers whose findings were each checked by a
  skeptic; what they found is fixed and listed in `archive\2026-12-07-overhaul-handoff.md`. The switch was made on 2026-12-06: after it the
  split check, the type check, 1147 tests and the build passed, and one throwaway evening was played on the real
  skill folder (the opening and one round of a fight with a roll from the Table's dice). Not tried: one of the
  owner's own saved evenings resumed after the switch (a throwaway one was, before the switch), and a new Setup.
- **Stage 6 of the overhaul (2026-12-06):** type check, 1197 tests and `npm run build` passed on branch
  `claude/stage-6-rulebooks`. Tried live on a throwaway work folder with copies of the owner's two Lemuria PDFs and
  the real Claude: the Rulebooks page refused the other edition and took the right one, and the GM answered a rules
  question the pack's summary leaves out from the book's pages, naming the pages (on the single skill, and again on
  the core and pack). After the review's fixes it was tried again in the browser on a throwaway folder (a refusal,
  a choice, an answer that arrives while the page is closed, taking the book away), and the GM's searches were
  checked on a throwaway git repository that ignores `Rules`, like the owner's. Not tried: the Rulebooks page on the owner's real Table (choosing the book is theirs to do),
  a book other than Lemuria's, and a new Setup with the PDF reader in it.
- **Stage 3 of the overhaul (2026-12-06):** type check, 1770 tests and `npm run build` passed on branch
  `claude/stage-3-screen`. Tried in a headless browser on throwaway folders with a pretend Game Master that uses
  no Claude: the start page (cards, menu, delete question, both seating pages, the three steps with a game picked,
  Settings, Help, the guide, Accounts, Rulebooks, a narrow window), a Lemuria fight with five players at 1400×850
  and at 900×800 (nothing scrolls; every element of the old table found again in its place, also with the real
  pack on the finished code) and an evening of the made-up game with rolls, marks, the tray and the sheet. Not
  tried: a live evening with the real Game Master on this build, the lantern and neon looks on a real game (no
  pack uses them yet; the made-up game shows lantern), a touch screen, and how the looks read to the owner's eye.
- **Stage 2c of the overhaul (2026-12-06):** type check, 1742 tests and `npm run build` passed on branch
  `claude/stage-2c-scenes`. Tried in the browser on throwaway folders with a pretend Game Master that uses no
  Claude: a clash of the made-up game (scores through passes to a new round, clicks on tracks, a counter, a tag's
  count, a mark from the list, the narrow window's strip opened) and a Lemuria fight, the second also on the
  finished build with the real pack (an evening saved mid-fight in the old form opened, clicks on Lifeblood, the
  strip opened and closed, the fight ended and the panel gone, the hero's condition still on the box). Not tried:
  a live evening with the real Game Master on this build (its three fight tools are held to the record to the
  letter), and going back in time across the change of the file's form on screen (held by tests).
- **Stage 2b of the overhaul (2026-12-06):** type check, 1691 tests and `npm run build` passed on branch
  `claude/stage-2b-dice`. Tried in the browser on throwaway folders with a pretend Game Master that uses no
  Claude: an evening of the made-up game (the pool tray with two rows of sheet numbers, limit and sixes rolled
  again, Fate and plain dice beside it, the cards in the boxes, what the GM is told) and a Lemuria evening (tray,
  a Task Roll with a bonus die from the Fight row, damage dice), the second also on the finished build with the
  real pack. Not tried: a live evening with the real Game Master on this build (its dice tool is held by the
  record to the letter).
- **Stage 2a of the overhaul (2026-12-06):** type check, 1610 tests and `npm run build` passed on branch
  `claude/stage-2a-sheets`. Tried in the browser on throwaway folders with a pretend Game Master that uses no
  Claude (the built server with `server\gm\gm.ts` swapped out): a Lemuria evening (the closed boxes, clicks on
  Lifeblood and Hero Points, the open sheet, a player without a character, what the GM is told with the next
  round) and an evening of the made-up game with every kind of live number for five players (no sideways
  scrollbar, clicks on a pool, a counter, counted and ticked boxes on the box and on the sheet; `party.md` changed
  only in those characters). A read-only comparison of old and new code on the owner's three real `party.md`
  files (ten characters, 355 comparisons, only counts printed) found one difference, which is meant: on three
  characters a list with a semicolon inside a bracket is now shown thing by thing. Five reviewers read the whole
  change and each finding was checked by another; what held was fixed or written down as meant (`archive\2026-12-07-overhaul-handoff.md`).
  Not tried: the review's last fixes on screen (tests only), a real GM turn on this branch, one of the owner's
  saved evenings resumed on it, and the window version. Seen and left for the new look (stage 3): on Lemuria's
  closed box the hidden −/+ of the last number reach 8px past the box, which gives the players' column a sideways
  scrollbar (not measured on `main`, but the box's markup and style rules are the same there).
- **Character voices (2026-11-29):** in a throwaway saga the GM marked its characters' lines and voice hints unasked;
  a German test scene was listened to as a file.
- **Version 2.2.0 (2026-12-15):** type check and 1929 tests passed on Linux (a cloud session). The ChatGPT GM was
  driven against the real Codex 0.172 with a stand-in for OpenAI's model service: a streamed reply, a dice roll
  through the Table's own tool, Stop, going back (the later turns were gone from what the model saw), resuming in a
  new process with the same and with new notes, and a conversation Codex does not have (a recap, no error). The
  built Table was looked at in a browser on throwaway folders: Accounts & keys with Codex missing, signed out, and a
  stand-in signed in (its plan and allowance bars), the GM menu's ChatGPT part, and an evening's opening played with
  ChatGPT chosen (on the stand-in). On the owner's PC (2026-12-16): the Setup built and passed its check (296 MB);
  ChatGPT answered as GM on the owner's own sign-in (the Table's own Codex 0.172, model gpt-6.3-astra), one reply in
  about 10 seconds with a 2d6 roll through the Table's dice tool; the `PATH` Windows has stored was read as
  PowerShell reads it (the same 28 folders). Type check and tests also pass on Windows (GitHub, pull request 23).
  Not tried: the install and sign-in windows, a whole evening with ChatGPT, and the installed copy.
- **Background sound (2026-11-29):** in a throwaway saga (at 1 % volume) the GM set the campfire sound for its
  opening and switched to the storm when the ship sailed into one, never mentioning it in the story. A players'
  choice crossfaded, and the sound came back after a reload and after Leave table and Resume. The fades and the
  turning down under the GM voice were checked by tests only, not heard.

## Open items

- **The door for friends:** in use on the owner's PC through a real tunnel since 2026-12-16 (the Table starts the
  tunnel; no pass and a made-up pass are refused). Guests choosing a character and the phone layout were checked
  on Linux only, with a stand-in for Cloudflare, a laptop-sized and a phone-sized window; not yet on a real phone.
  The GM's voice on a guest's page was checked by tests only (the route with a stand-in voice): never heard, and
  not on a real phone.
- **Invite friends, first real try (2026-12-17, owner's PC, throwaway folders):** the real cloudflared 2026.12.0
  printed its address the way the Table reads it, and the link led strangers to Cloudflare's sign-in. It also showed
  the `config.yml` problem fixed in 2.3.0. Still to see: that the friends' pages arrive addressed to that address,
  and one real sign-in with an emailed code. Cloudflare calls Quick Tunnels "for testing and development" and promises no uptime.
- **Google as GM has not run on the owner's PC yet.** On 2026-12-15 the owner installed Google's Antigravity app,
  and **Check again** found no Google. On 2026-12-16 the PC had the app (2.41.1) but no Antigravity CLI (`agy`, which
  the Table needs) anywhere on its disk. 2.2.0 says just that on Accounts & keys and has an Install button (winget,
  `Google.AntigravityCLI`); it also reads the `PATH` Windows has stored (checked on the owner's PC) and winget's
  places, so Check again finds a CLI installed after the Table started. Known
  limits: Google AI Plus has a small weekly quota (shown under Accounts & keys since 2.2.0); going back restarts
  Google's memory with a recap; switching AI clears the points to go back to; a Google GM needs the Table's own GM
  instructions (refused with a skill installed for Claude); the GM menu learns Google's models when the Table starts
  or Accounts & keys is opened.
- **ChatGPT as GM, one real reply so far (2026-12-16):** on the owner's sign-in it answered and rolled through the
  Table (see "What was verified"). Still to see on the PC: Accounts & keys showing ChatGPT ready, a ChatGPT model
  chosen in the GM menu, and a throwaway saga played (a picture, a sheet change, Stop, go back, resume after a
  restart). Known limits: switching AI clears the points to go back to; a ChatGPT GM
  needs the Table's own GM instructions; its limits are those of the owner's ChatGPT plan, shared with any other use
  of Codex; with *Usual* chosen, the model set in Codex's own settings answers (a thinking effort above medium is
  turned down at the table).

- **Waiting for the owner (2026-12-06):** removing the plugin copy of the old Lemuria skill in the Claude app,
  which ordinary chats would otherwise still offer beside the new skill (the Table is not touched by it).
- **Overhaul, left out on purpose:** what stage 3 left out (`archive\2026-12-07-overhaul-handoff.md`, "Stage 3": typefaces and corners by look, the look
  chosen while creating a campaign, paper sets by look); and general table manners that still stand only in the
  Lemuria pack (a default for sex and gore, ending on a cliffhanger, hooks from the characters' back-stories) have
  no general form in the core yet. Both are changes to the skill, so the owner's word comes first.

- **The Setup in `Installer\` is 2.2.0** (built on the owner's PC on 2026-12-16 from pull request 23's branch; 296 MB;
  its check passed). It brings the fight's own tab, Google and ChatGPT as GM, and the −/+ reached by Tab and by a
  tap. It carries neither Google's CLI nor Codex: on another PC, Accounts & keys installs them (Install buttons).
  Old Setups are not kept anywhere (the owner deleted `C:\AIProjects\Lemuria-Table-old-Setups` on 2026-12-24; don't
  make such a folder again). A new Setup (`npm run dist`) may download about 110 MB; ask the owner first.
- **Compact player boxes, known limits:** six players, or several boxes with rolls waiting, still scroll a little. In a
  narrow window (under 60rem) the players' area is still capped at 40% of the height (an older choice, unchanged). The
  −/+ next to the numbers can be reached with Tab and by a tap since 2026-12-15 (checked in a browser with a made-up
  page, mouse, keyboard and an emulated touch screen; not yet on a real touch screen).
- **Mistake on 2026-12-01:** before reading the testing rules, Claude opened the real saga with "Resume last evening",
  which ran one real GM turn there. Two test rolls made there were taken back; a roll that was already waiting in
  another player's box was left as it was.

- **Background sound, to be heard by the owner:** the loops were never listened to by Claude. A scene that sounds wrong
  can be swapped for another CC0 recording (see `make-ambience-loops.sh`). The cave is quieter than the rest (its drips
  are loud peaks). On a resumed evening the GM may set its own scene over the players' last choice.
- **Character voices:** age (old/young) is not used yet when a voice is picked automatically.

- **Large files:** the two of over 1000 lines were split on 2026-12-15 (`server\table.ts` is 461 lines, the fight
  board is seven parts in `server\table\fightBoard\`), and in version 2.2.0 the start of the program (`server\app.ts`,
  its parts in `server\startup\`), the start page (`web\components\SetupScreen.tsx`, its parts in
  `web\components\setup\`) and the dice (`DiceTray.tsx`, `LaneDice.tsx`, `LaneRolls.tsx`). Still long:
  `server\rulebooks\rulebooks.ts` and the longest tests (`tests\sheetRead.test.ts`, `tests\sheetEdit.test.ts`,
  `tests\table.test.ts`).
- **Duplicated helpers:** writing a file whole is one helper since 2026-12-15 (`server\wholeFile.ts`); JSON object
  files (`server\jsonFile.ts`), key files (`server\envFile.ts`) and the Codex start-up (`server\pictures\codexRun.ts`)
  each have theirs. Still several ways: reading a JSON file that may be damaged (the saved evening, the cast, the
  fight and the looks each set a broken file aside in their own words).
- **Packages with known weaknesses (`npm audit`):** none since version 2.2.0. The 17 left on 2026-12-15 (all in the
  tools that make the Setup) went with electron-builder 27, a prerelease pinned exactly, and two pinned packages
  (see "Making the Setup" in `DEVELOPING.md`). Move to its final 27.x once there is one.
- **No style checker:** the code has a type check and tests but no linter or formatter.
- **`.claude\launch.json`** has absolute paths into this PC. It was taken out of git on 2026-12-06 (the file stays on this PC).
- **Git (since 2026-12-05):** the whole project folder is one repository with a private GitHub remote. It holds the
  program, the docs, the GM skill and the sagas. Handling rules: `rpg tools\CLAUDE.md`.
- **Claude's 30 days:** Claude deletes a conversation's memory after 30 days unless its own settings say otherwise.
  The Table leaves that setting alone (it is the owner's Claude setting) and instead recovers with a recap. The
  oldest saved evenings are from 2026-11-25.
- **Not seen yet:** Windows SmartScreen's warning on the unsigned Setup.
- **Not tried yet:** installing and playing on a second PC (the friend's PC), including a saga round trip.
- **Not tried:** the installed copy with ChatGPT (as GM or painter). It uses a Codex installed on that PC, which
  Accounts & keys installs with OpenAI's own installer. OpenAI's Codex app from the Microsoft Store (the owner has
  it) keeps its own `codex.exe` in its protected app folder, which the Table does not look in: such a PC still needs
  the Install button.
