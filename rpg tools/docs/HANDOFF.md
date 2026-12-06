# Handoff: the overhaul to several games, stages 0 and 1 (2026-12-06)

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
| 0 | The Table finds the sagas again, backups hold them, lost memory is recovered | built and pushed; its pull request waits for the owner to sign in to GitHub in the app's browser pane (there is no `gh` on this PC) |
| 1 | Rule systems as packs; Lemuria is the first pack; the skill is split into a core and a Lemuria pack | built and pushed; open its pull request (onto the stage-0 branch) if there is none yet. **The switch to the new skill waits for the owner's go-ahead** (see below) |
| 6 | Rulebooks screen, a text copy of the books, lookups | next |
| 2 | General sheets, dice and scenes (three pull requests) | |
| 3 | The screen follows the game: colours, looks, the system step, a neutral name | |
| 4 | Fate Core pack | |
| 5 | Shadowrun 5 pack at starter depth | |
| 7 | Setup and second PC | |

What still needs the owner's word before it happens: merging any pull request; the new core skill and the Lemuria
pack replacing the current skill (show them first, stage 1); downloading new background sounds (stage 5); the 110 MB
Electron download for a new Setup (stage 7).

## Stage 1: what changed

Branch `claude/stage-1-rule-packs`, started from the stage-0 branch. How packs, `campaign.json` and the GM's
instructions work is written up in `DEVELOPING.md`, "The GM skill and the games' packs". In short:

- **The skill is split, and the old one still runs.** `GMSkill\SKILL.md` is untouched. Beside it wait the core for
  every game (`GMSkill\SKILL.new.md`) and the Lemuria pack (`GMSkill\systems\bol`). Text was moved, not rewritten:
  a program proves that each of the 490 passages of the old skill is in exactly one new file, word for word, except
  31 listed ones (`docs\skill-split.md`, made by `table-app\scripts\check-skill-split.mjs --notes`).
- **The Table reads the pack.** Its notes for the GM take the game's words and three passages (the GM's rolls, the
  players' rolls, fights) from the pack. For Lemuria the notes are byte for byte what they were
  (`tests\tableNoteGolden.test.ts`, made from the program before the change).
- **A campaign says which game it is** in `campaign.json`. No file means Lemuria; an unreadable file never means
  any game. New campaigns get the file; nothing is written into the owner's existing sagas.
- **Two ways the GM gets its instructions**, decided by what `GMSkill\SKILL.md` is (`server\skill.ts`). The old
  single skill: exactly as before. The core: core and pack handed over as text, Claude's skills off for the GM.
- **Backups and the Setup** take the whole skill folder (`server\backup.ts`, `scripts\skillCopy.mjs`).
- **The start page** shows a campaign that cannot be played with the reason, and a pack with a mistake.

### The switch, when the owner says go

The owner has been shown the new core, the pack and the 31 passages (a Claude Doc:
https://claude.ai/artifact/BjAgAc6NrwiHfUSCXHUZpa). **Until they say yes, change nothing in `GMSkill\SKILL.md`, the
installed skill or `table-app\gm-skill`.** On their yes:

1. `GMSkill\SKILL.new.md` replaces `GMSkill\SKILL.md` (the old text stays in git, commit `b4a397b`).
2. Copy the folder (`SKILL.md` and `systems\`) to `%USERPROFILE%\.claude\skills\tabletop-game-master`, for
   ordinary chats. Remove `%USERPROFILE%\.claude\skills\barbarians-of-lemuria-dungeon-master`, and ask the owner to
   remove the plugin of the same name in the Claude app (a second copy of the old skill).
3. Run `node scripts\check-skill-split.mjs` and the tests, `npm run build`, and play one throwaway evening.
4. Update `CLAUDE.md`, `DEVELOPING.md`, `README.md` and `STATUS.md`, which still describe the wait.

Saved evenings of the owner's sagas were begun with the old skill. Resumed after the switch, the GM still remembers
the old skill's text from that conversation and gets the new one as well. Tried live: it carried on without trouble
(see below). The two texts say the same things, since one was cut from the other.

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

## How stage 1 was checked

- Type check clean, all tests pass (see `STATUS.md` for the count), `npm run build` passes.
- **Three live evenings on throwaway folders, with the real Claude**, all on the same small test saga
  (two heroes, a fight against six rabble and a villain):
  - *Before:* the stage-0 program with today's installed skill. The reference.
  - *New evening on the core and pack* (a copy of the skill folder in which the core is `SKILL.md`, reached with
    `LEMURIA_SKILL`): recap, sound, a map, the fight on screen with the rabble as a group and the villain's
    Lifeblood, every roll on its own code-style line with its sum, the GM's rolls shown with what they were for,
    a hero's Lifeblood changed on the sheet, going back with the numbers restored, voice hints for the people of
    the story. Asked out of character, the GM said it has no Skill tool, is shown no skills, and has its
    instructions as text; it answered four Lemuria rules questions correctly from the pack.
  - *The "before" evening resumed on the core and pack* (the state the owner's saved evenings are in after the
    switch): it carried on in the middle of the fight, remembered its first scene, answered the same rules
    questions correctly, and going back to a point from before the switch put the numbers and the fight back and
    was replayed without trouble. Asked, the GM said it goes by the instructions written into its notes and
    still has the old skill's text in its memory of that evening, "mostly the same rules in an older layout".
- With `LEMURIA_TRACE=1` the black window shows what the GM is offered. In the new way `Skill` is not among its
  tools. (The list of skills in that line still names every skill on the PC, whatever is passed: it is the
  list of what was found, not of what the GM is shown.)
- **The rules quiz** (`GMSkill\quizzes\bol.md`): 16 questions on Lemuria's rules, each answer checked against the
  rulebook and written in our own words with its printed page. Run in a new evening on the core and pack, on
  throwaway folders with an empty `Rules` folder, the GM asked to use no tools: 16 of 16 (pass mark 14). The
  book that matches the pack's page index is the Mythic+ PDF whose file name starts with `ilide.info`; the other
  PDF in `Rules\BarbariansOfLemuria` is another edition with other page numbers.
- An independent review by five reviewers, each finding checked by a skeptic. Nothing serious; what it found is
  fixed, with a test each (next section). A second pass of three reviewers then went over the fixes.

## What the stage-1 review changed

- **A game without a pack is never taken for Lemuria.** The core lets the GM run such a game in an ordinary chat.
  It now also tells it to write a `campaign.json` with a short name of its own for that game, and never to start a
  campaign without the file. The Table then says that it has no pack for that campaign, instead of listing it as
  a Lemuria saga (a folder without the file is Lemuria, because that is what every old saga is).
- **The GM cannot make a folder where one of the Table's files belongs** (`server\permissions.ts`): a path that
  runs through `campaign.json`, `fight.json`, `cast.json` or `undone.md` inside the saga is refused. A folder
  called `campaign.json` would have locked a saga until the owner removed it by hand.
- **The start page can look again.** When a pack or a `campaign.json` was wrong and has been put right, the page
  asks the Table again on its **Look again** button and whenever its window is come back to. Before, only a
  reload did. Its rules (Start off, no Resume, whose heroes may come along, which campaign is picked first) are
  now in `web\setupRules.ts`, with tests; a pack's mistake stands once at the top and its campaigns point to it.
- **A Setup is not built with a pack the Table would refuse** (`scripts\packCheck.mjs`, in prepare-dist before
  the long build and in check-dist on what was packed).
- **Making a campaign** (`server\campaigns.ts`): `campaign.json` is written before `party.md`, and a campaign that
  could not be made leaves no folder behind. The pack's text is read before the folder is made.
- **Smaller things:** the core is known by its name also when the line is written in quotes or with a comment
  (`server\skill.ts`); a pack's name and its words for the notes must be one line, and no file may be named
  twice (`shared\system.ts`); a pack file is not named twice to the GM when its name on disk has capitals; in
  the new way the notes tell the GM that the pack is written out and not to be opened, and no longer offer a
  "skill's folder" to search; "A stretch costs" in the pack reads like the old skill again (a stretch that is
  still plausible costs a Hero Point; it does not buy the implausible).
- **The split checker is stricter** (`scripts\check-skill-split.mjs`): a passage is looked for among the new
  files' own passages, exactly as often as it was there, and `--notes` writes the list only when nothing is wrong.
- **The second pass** (three reviewers, three skeptics, over these fixes) found nothing serious. What it led to:
  looking again no longer makes the start page and the Accounts panel forget what they were just told (a refused
  start, "Backing up…"), unless the campaigns or packs have changed meanwhile (`web\store.ts`); the **Look again**
  line is not shown for a campaign whose game simply has no pack on this PC; the core says which form the name of
  a game without a pack must have (the Table accepts no other), speaks of a campaign *folder* without a
  `campaign.json` (a game played with no folder at all is not a Lemuria game), and has the record that is posted
  when no folder is reachable name its game on its first line; a new campaign's folder is made by one plain step
  that fails if a folder of that name appeared meanwhile, so that clearing up can never touch another's folder;
  the refusal that tells the GM how to search no longer names a "skill's folder" in the new way.
- **Looked at and left as it is:** question 10 of the quiz rests on a rounding the pack states only for brawling
  (the pack's wording there is the old skill's); the pack's lookup row "Secret rolls: nothing in the rules calls for one" (it is
  about the rulebook; the Table's notes say when to hide a roll); the same true sentence shown for several sagas.
- **Left for the stage that writes the second pack (stage 4):** general table manners that stand only in the
  Lemuria pack today (a default for sex and gore when the table names none, ending a session on a cliffhanger or
  a rest, hooks from the characters' own back-stories, letting a villain escape once) get a general form in the
  core, so another game does not lose them; the notes write "a hero", and a game whose word is "investigator"
  needs "an".
- **Left for later stages, as planned:** an exported saga saying its game and pack version, with a new format
  number for other games (stage 4 or 7); the program's and packs' versions on the start page and in Help (stage 3
  or 7); `books.json` for the page index (stage 6).

## How stage 0 was checked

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
  `dist\`). The stage-1 branch is checked out and was built on 2026-12-06, so both run stage 1, and that is what the
  owner plays on. For Lemuria that is the same play as before: the old skill, the same notes. After changing code, run `npm run build`, or the shortcut still runs the older build. Do not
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
