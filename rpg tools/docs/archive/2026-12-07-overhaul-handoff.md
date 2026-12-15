# Handoff: the overhaul to several games, every stage merged, Shadowrun at full depth, The Table 2.1.0 (2026-12-07)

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
| 0 | The Table finds the sagas again, backups hold them, lost memory is recovered | merged into `main` on 2026-12-06 on the owner's word (pull request https://github.com/over9kay/DungeonMaster/pull/2) |
| 1 | Rule systems as packs; Lemuria is the first pack; the skill is split into a core and a Lemuria pack | built, **the switch to the new skill made** (see below), and merged into `main` on 2026-12-06 on the owner's word (pull request https://github.com/over9kay/DungeonMaster/pull/3) |
| 6 | Rulebooks screen, a text copy of the books, lookups | built, reviewed and merged into `main` on 2026-12-06 on the owner's word ("merge"; pull request https://github.com/over9kay/DungeonMaster/pull/4). The installed chat skill got the pack's `books.json` afterwards. The owner chose the Lemuria book on the Rulebooks page of their real Table the same day (its text copy, 234 pages and the stamp, is in `Rules\.text\bol\core`) |
| 2 | General sheets, dice and scenes (three pull requests) | **merged** into `main` on 2026-12-06 on the owner's word (2a: pull request 6; 2b, the follow-up rolls: pull requests 7 and 8) |
| 2c | Fights as scenes of the pack | **merged** into `main` on 2026-12-06 on the owner's word (pull request 9) |
| 3 | The screen follows the game: colours, looks, the system step, a neutral name | **merged** into `main` on 2026-12-06 on the owner's word (pull request 10, https://github.com/over9kay/DungeonMaster/pull/10) |
| 4 | Fate Core pack | **merged** into `main` on 2026-12-06 on the owner's word ("continue, i approve"; pull request 11, https://github.com/over9kay/DungeonMaster/pull/11); the skill folder was copied to the installed chat skill. See "Stage 4: what changed" below |
| 5 | Shadowrun 5 pack at starter depth | **merged** into `main` on 2026-12-06 on the owner's word ("merge."; pull request 12, https://github.com/over9kay/DungeonMaster/pull/12); the skill folder was copied to the installed chat skill; the pack's id is `shadowrun-5`. See "Stage 5: what changed" below. Its city sounds: branch `claude/city-sounds`, see "City sounds" below |
| 7 | Setup and second PC | **merged** into `main` on 2026-12-06 on the owner's word ("merge"; pull request 14, https://github.com/over9kay/DungeonMaster/pull/14, after the city sounds' pull request 13); the skill folder was copied to the installed chat skill. See "Stage 7: what changed" below |

What still needs the owner's word before it happens: merging any pull request; a changed wording in the core or in
a pack that is already played (show it first, and list it in the pull request); the 110 MB Electron download for a
new Setup (stage 7; the owner said yes on 2026-12-06: "start stage 7, dont ask for download, i approve"). The owner said yes to the city sounds on 2026-12-06 ("download city background sounds").

**The owner's answer on Shadowrun's full depth (2026-12-06): "use shadowrun 5 rules".** Read as: the Fifth Edition
books count (the core rulebook and the 5th-edition supplements in `Rules\Shadowrun`, such as Run & Gun, Street
Grimoire and Run Faster); nothing from other editions. Full depth was merged as pull request 15 on 2026-12-07 (see "Shadowrun full depth" below).

Pull requests are opened in the app's browser pane, where the owner is signed in to GitHub (there is no `gh` on this
PC): `https://github.com/over9kay/DungeonMaster/compare/<base>...<branch>?expand=1`. The app cannot bind them to the
session without `gh`, so their state is read in the browser.

## Shadowrun full depth: what changed

**Merged** into `main` on 2026-12-07 on the owner's word ("merge and make new setup"; pull request 15,
https://github.com/over9kay/DungeonMaster/pull/15); the skill folder was copied to the installed chat skill. Branch
`claude/shadowrun-full`, on the owner's word ("expand Shadowrun from the starter rules to the full Fifth Edition rules").

- **Scope**: the whole *Core Rulebook* (2nd printing, errata checked) is the base; *Run & Gun*, *Street Grimoire* and
  *Run Faster* are optional rules a group switches on at session zero (written as `- Books:` under "How we play" in
  the campaign's `world.md`). The owner's other SR5 PDFs (Bullets & Bandages, Shadow Spells, Aetherology, Stolen
  Souls, the setting books) are left out.
- **Pack `shadowrun-5` 2.0.0** (format still 8, no program change): the five start files rewritten at core depth;
  `opposition`, `magic`, `matrix`, `rigging`, `gear` expanded; new on-demand files `creation.md` (the priority
  method), `skills.md`, `hazards.md` (healing, toxins, drugs, fatigue, falling, barriers) and
  `options-runandgun.md`, `options-grimoire.md`, `options-runfaster.md`. About 88,000 words in all (was 20,000); the
  start files about 13,000 (was 8,400). Procedures are complete for a PC without the books; long catalogues give
  common entries and page cites. `table.md` now allows `wounds waived` on every resistance test and Fading.
- **books.json**: Run & Gun (`rg`), Street Grimoire (`sg`), Run Faster (`rf`) added. The two old entries had wrong
  page counts (Rules of the Street is 90 pages, not 91; the core 2nd printing 489, not 490, as the Table's own PDF
  reader counts them), so choosing those PDFs on the Rulebooks page would have been refused; put right.
- **How it was made and checked**: six writers from the book text (copyright: own words, page cites; an 8-word
  overlap check against the books finds only stat lines and lists), each file checked against the books by a second
  reader, then a cross-file review (16 findings, fixed). Quiz: 16 new questions (17-32) written from the books by a
  reader who had not seen the pack; the real Game Master scored 16/16 and 15/16 (the one miss was a pack error,
  fixed).
- **Not done**: a long evening of play at full depth (only the opening scene and the quiz); new Table buttons for
  rules the tray has no row for (declared, the GM handles them).
- **The Table 2.1.0** (branch `claude/setup-2.1.0`, on the same word): only the version in `package.json`; `npm run
  dist` built `Installer\The Table Setup 2.1.0.exe` with Shadowrun 2.0.0, so a friend's PC can play full-depth
  campaigns.
- **After the merge** (done 2026-12-07): copy `GMSkill` to the installed chat skill.

## Stage 7: what changed

Branch `claude/stage-7-setup`, from `claude/city-sounds`.

- **The neutral name** (decision 3): the window, the shortcut and the Setup file are called "The Table"
  (`The Table Setup 2.0.0.exe`); the program is version 2.0.0. `productName` and `appId` stayed as they were, so the
  new Setup installs over the old one into the same folder (`%LOCALAPPDATA%\Programs\lemuria-table`), and data and
  add-ons stay where they were (`%APPDATA%\Lemuria Table`, `%LOCALAPPDATA%\Lemuria Table\addons`).
- **Versions shown**: the start page's bottom line and Help say the program's version and each game's pack version
  ("The Table 2.0.0 · Lemuria 1.8.0 · Fate 1.2.0 · Shadowrun 1.1.0"); during an evening Help names only that game.
- **A campaign file names its game**: `lemuria-saga.json` has `system`, `game` and `pack` (the pack's version).
  Lemuria campaigns stay `format: 1`, so a Table from before 2.0.0 still reads them; other games are `format: 2`,
  which an old Table refuses. Importing refuses, in a plain sentence, a campaign whose game is missing on this PC
  or whose pack is newer than this PC's. A file from an old Table (no `system`) imports as before.
- **Docs**: `Playing at a friend's place.md` rewritten for three games, the readme, the backup's restore text.
- **Checked on this PC with the real Setup**: the old 1.0.0 Setup was installed silently, then the 2.0.0 Setup over
  it (same folder, the shortcut "The Table" on the desktop and in the Start menu, the old shortcut gone). The
  installed program, run on throwaway folders: exported a campaign of each game; on a second set of folders (a
  "friend's PC") imported them, plus a Lemuria file the old 1.0.0 Table had exported; refused a file with newer
  Shadowrun rules and one of a game it does not have; the start page and Help showed the versions; an evening of
  each game started. Then uninstalled again.

## City sounds: what changed

Branch `claude/city-sounds`, from `main` after stage 5 was merged.

- **Thirteen new background sounds**, Freesound CC0 only like the old ones, downloaded with the owner's yes: city
  street, city at night, rain on a city street, bar, outside a nightclub, factory & machines, abandoned building,
  office, server room, parking garage, underpass & subway, sirens, gunfight. Loops in
  `table-app\web\public\ambience`, makers in its `CREDITS.txt`, originals in `rpg tools\ambience-downloads`, the
  script's table has their offsets.
- **A game names its own sounds**: `system.json` `"sounds"` (format 8). The GM's sound rule, `set_sound` and the
  players' Scene list offer only those, in the pack's order; a sound the game does not offer is ignored from the
  browser. A pack without the list offers the old fourteen (Lemuria and Fate, unchanged: their note and tool are byte
  for byte as before). Shadowrun 1.1.0 lists the city first, then rain, storm, night, forest, desert, cave, crypt and
  campfire. `bol` 1.8.0 and `fate` 1.2.0 changed only their format.
- **Checked**: 1843 tests; on a pretend Table the Shadowrun Scene list showed the city sounds and `citynight.ogg`
  loaded.

## Stage 5: what changed

Branch `claude/stage-5-shadowrun`, from `main` after stage 4 was merged.

- **Shadowrun, Fifth Edition is a game of the Table**, at starter depth: the scope of the Alphaware box's *Rules of
  the Street*, plus from the core rulebook (2nd printing) the defences that cost Initiative, teamwork tests and grunts
  with a Professional Rating. Pack `GMSkill\systems\shadowrun-5` (neon look; rules, combat, characters, adventures
  and world handed over at the start; opposition, magic, matrix, rigging and gear opened when a scene needs them;
  books.json names *Rules of the Street* and the core rulebook's 2nd printing). Where the booklet and the core
  disagree, the core wins; the pack's `rules.md` lists those rulings. Packs are **format 7**; `bol` 1.7.0 and
  `fate` 1.1.0 changed only their format.
- **New in the core** (`DEVELOPING.md`, the dice section): a limit picked from a ratings group of the sheet
  (`limit.from`), a wound penalty the Table reads off the sheet and names in the roll (`modifier.penalties`, which a
  player may waive for resistance rolls), Push the Limit paid from Edge before the roll (`explode.pays`,
  `trackerMax`, `noLimit`), the follow-ups `pushAfter` and `closeCall`, one payment per roll from a tracker
  (`pays.once`), and the GM's tool texts use the game's word for a character instead of "hero" (Lemuria unchanged).
- **Characters**: with the owner's books the GM can copy one of the box's ready-made runners from the record sheets
  (they are not a book of the pack yet, so only by hand); without books the pack has five original sample runners.
- **Quiz** `GMSkill\quizzes\shadowrun-5.md`: passed 16 of 16 with the real Game Master.
- **Review**: four independent readers, 18 findings held up, all fixed.
- **Tried with the real Game Master** on throwaway folders: a Matrix action (Hack on the Fly on a host), initiative
  rolled by the players and scores set from the sheet's Initiative line, a combat started on screen with a PR 3
  grunt, Push the Limit, a spell, drain, the hidden Overwatch Score.
- **Not built**: map figures for drones, vehicles and gunmen (the fantasy figures stand in); new background sounds
  for a city (a download, asked for separately); a button for Seize the Initiative and Blitz (declared, the GM takes
  the Edge off); full depth (Run & Gun, Street Grimoire, Run Faster) and campaign options to choose it.
- **The core's table manners** (owed since stage 1: a default for sex and gore, ending on a cliffhanger, hooks from
  back-stories) are still only in the Lemuria pack; moving them is core wording to show the owner first.
- **After the merge** (done 2026-12-06): copy `GMSkill` to the installed chat skill.

## Stage 4: what changed

Pull requests 7, 8, 9 and 10 were merged into `main` on 2026-12-06 on the owner's word ("merge everything and continue
where you left off"). The owner paused once that day and said "continue" later. Branch `claude/stage-4-fate` starts
from stage 3 with `main` merged in.

- **Fate Core is a game of the Table**: the pack is `GMSkill\systems\fate` (rules, characters, table, books, a
  `system.json` with lantern look, 4dF dice, invokes as follow-up rolls, stress and consequences as ticked tracks,
  aspects and boosts as tags with free invokes). Packs are **format 6** (`SYSTEM_FORMAT`); `bol\system.json` is
  format 6, version 1.6.0, nothing else changed in it.
- **New in the core** (each described in `DEVELOPING.md`): late follow-ups (`late`), follow-ups paid from a tag's
  count (`pays.tag`; the roll's text names the tag), ticked opponent tracks, tag options `counts.start`,
  `counts.gone` (needs a start), `gmGives` (players cannot add one), `sceneFirst` (the scene first, and the fight
  panel may take 60 % of the column instead of 45 %), the kind named in what the GM reads, the World button
  (the campaign's `world.md`), a crowded-box layout fix. A round sent at once for one player (`sendRound` with
  `only`) leaves the others' read rolls open for a late follow-up; at most 72 rolls wait in an evening.
- **The owner's two Fate answers** (2026-12-06): the core skill's description names Fate Core and `systems\index.md`
  has its row; English game terms first, and the GM asks once, the first time the players write German, whether
  they want the German book's terms (noted in `world.md`).
- **Quiz** `GMSkill\quizzes\fate.md`: passed 16 of 16 with the real Game Master from the pack alone.
- **Tried with the real Game Master** on throwaway folders (two players, six rounds): an advantage created, a late
  invoke, a free invoke used by the other player, a paid reroll, compels accepted and refused, a consequence on an
  opponent, the GM's fate points, the books checked. **Not tried live**: a concession, a contest, stress clearing,
  a boost, an invoke by the GM, making characters for a new Fate campaign.
- **Review**: four independent readers; what they found and was real is fixed (commit "fixes from the review").
- **Not built**: an "Action" row in the dice tray (Overcome, Create an Advantage, Attack, Defend are words in the
  roll's label), aspects as chips on a player's box (they stand on the sheet and on the scene), campaign options on
  the new-campaign step.
- **After the merge** (done 2026-12-06): copy `GMSkill` to the installed chat skill (`~\.claude\skills\tabletop-game-master`).

## Stage 3: what changed

Branch `claude/stage-3-screen`, on top of stage 2c. How it works is in `DEVELOPING.md` ("Looks" and the four
paragraphs after it). In one sentence: the page no longer looks and talks like Lemuria by itself; a game's pack
says which look and which words it has, a campaign may choose another look, the start page shows the campaigns as
cards, and the window calls itself "The Table".

- **The Lemuria pack was changed, data only:** `bol\system.json` is format 5, version 1.5.0, and has a `look`
  part: the torchlit look, the badge "Lemuria", one sentence about the game ("Sword and sorcery in a savage age.
  Heroes are made of four attributes, four combat abilities and four careers."), its dice in a few words ("2d6 +
  attribute + career or combat ability, 9 or more") and the picture style line the code held before, word for
  word. No prose was touched. The two new sentences are shown on the new-campaign step and in Help; **they are new
  wording the owner has not seen before the pull request** (listed there). It was changed in the branch's last
  step, together with the build. After the merge, copy it to the installed chat skill.
- **Lemuria's table is unchanged below the top bar**, checked element by element against the build before
  (colours, typefaces, places, widths). The top bar is lower (59 instead of 97 pixels): voices, voice speed, sound
  volume, picture source and the model moved behind **Settings**, Keys and How to play behind **Help**. Five
  players fit at 1400×850 without scrolling, with a box 105 pixels high.
- **Meant differences for Lemuria:** the name on screen ("The Table" with the badge "Lemuria"); the start page;
  the dice tray opens beside the box instead of inside it (inside it in a narrow window); sentences outside a game
  say "campaign" and "character" (import, export, backups, the welcome, refusals at the start); the notice after
  going back says "the numbers on the sheets" instead of "Lifeblood, Hero Points"; a portrait without a usable
  handle is "hero number 2" as before, from the pack's word.
- **Names on disk did not change:** the data folder `Lemuria Table`, `.lemuria` campaign files, the `sagas`
  folder in a backup, the shortcut, the Setup's name (stage 7 may rename the Setup).
- **A crowded box** (the made-up game: four numbers, ticks, a penalty) is 106 to 133 pixels high; five fit at
  1400×850. With rolls waiting it grows and the list scrolls. Its −/+ sit under the number and appear when the
  mouse rests on it or the keyboard reaches it.
- **The review** (four readers, each finding checked by a second) held eleven things, none in Lemuria's play: two
  trays or two panels open at once; Settings or Help left open switched the talk keys off with nothing saying so
  (the talk keys now work while they are open, and a press elsewhere closes them); in a narrow window the panels opened over their own buttons; a crowded box
  in a tall window spread its lines apart; the −/+ of a crowded box caught a click meant for the line below; a
  delete question that stayed open behind another page; characters brought along from a game that was no longer
  the chosen one; the guide named a button a new campaign does not have; the going-back notice named Lemuria's
  numbers in every game. Ten fixed, and the fixes tried again with real mouse presses (the first cure for the −/+
  did not hold and was redone). **Left as it is:** "Played today" on a card comes from the files' dates, so a
  campaign imported today says "Played today" until it is played.
- **Not built, on purpose** (said in the pull request): choosing the look while creating a campaign (it is on the
  card's menu and in Settings afterwards); corners by look; typefaces of their own for lantern and neon (all three
  looks use fonts Windows has, so there is nothing to download or license); paper sets and map figures by look;
  per-game options on the new-campaign step; "last backup" in the footer; the program's and the packs' versions on
  the start page (stage 7). The GM's tool descriptions in `server\tools` still say "hero" in any game.
- **Tests that had to change:** `systems`, `books`, `diceSchema`, `rulebooks` (packs are format 5); `table`
  (`played` in the list of campaigns); `tableSystems` (what the Table says of its games; refusals say
  "campaign"); `store` and `lemuriaFightGolden` (the evening message carries the game); `setupRules` (cards, the
  game step, the game's words); `sagaTransfer`, `sagaTransferClient`, `sagaZip`, `welcome`, `backup` (sentences
  that said "saga" say "campaign"); `tableGoBack` (the notice); `guide` follows the new button names through the
  source; the made-up game's pack in `tests\fixtures\packs\tales` (format 5, with a look). New: `looks`,
  `tableLooks`, two in `pictures`.

## Stage 2c: what changed

Branch `claude/stage-2c-scenes`, on top of the follow-up rolls. How it works is in `DEVELOPING.md` ("Scenes from
the pack"). In one sentence: the Table no longer knows what "rabble", "Lifeblood" or a "condition" is; the game's
pack says what kinds of opponents there are, what is counted on them, how the order of action goes and what lies
on the scene, and the fight panel, the narrow window's strip, the players' boxes and the GM's three fight tools are
made from that.

- **The Lemuria pack was changed, data only:** `bol\system.json` is format 4, version 1.4.0, and has a `scene`
  part (rabble counted by heads, toughs and villains with Lifeblood, a list order, conditions, and the words of the
  three tools as the code held them). No prose was touched. It was changed in the branch's last step, together
  with the build. After the merge, copy it to the installed chat skill
  (`~/.claude/skills/tabletop-game-master/systems/bol/`).
- **Lemuria is held still by a record** made with the code before (`lemuria-fight.golden.json`): 70 steps of a
  fight (the GM's calls and the players' clicks, with every answer and refusal), the three tools as the GM sees
  them, the panel, the strip and the boxes as drawn. **Meant differences:** the narrow window's strip has a head
  with an Open button (it opens into the whole panel; before it was one line that could not be opened); two
  malformed clicks that no button sends are now answered "Not a click."; the note for the GM about an opponent's
  Lifeblood has a key ending in `:lifeblood` instead of `:lb` (an old note in a saved evening is renamed when
  read).
- **`fight.json` has a format number (2).** Old files are read as they are (also the copies kept for "go back")
  and written in the new form at the next change. **One way:** a build from before this stage sets the new file
  aside as broken. An evening saved mid-fight by the older build was opened on this build on a throwaway folder.
- **New for other games** (the made-up game uses all of it; Lemuria none): an order by score with passes and
  rounds and a "goes first" mark; opponents with several tracks or none; allies and fighters that belong to a
  player; zones; tags with counts, on fighters, zones or the scene, that the GM may hide; scene counters, also
  ones the GM keeps to themself until revealed.
- **What the players see goes through `forPlayers`.** A hidden tag is not there for a player: not sent, not
  counted against what they may add, not touched by a click, and a guess at its words is answered like any other
  text.
- **The review** (four readers, each finding checked by a second) found 19 things that held, none in Lemuria's
  fight as played: hidden tags that a guess or the limit could give away; by score, `next_turn` in the same call as
  a step that already moved the turn skipped someone; a round begun by a click was begun again by the GM; equal
  scores kept the first round's order; a score for a misspelt name stayed for good; pack words the tools could not
  carry (`count`, `amount`, `constructor`); hand-edited files. All fixed and tested. **Left as it was for
  Lemuria, on purpose:** in a list order, removing the turn-holder together with `next_turn` passes the turn twice,
  as it did before (a test in `fightBoard.test.ts` holds it); change it only with the owner's word.
- **Not built, on purpose:** paying a follow-up roll from a tag's count (Fate's free invokes) and a follow-up on a
  roll that has already gone out with a round; both are owed before the Fate pack (stage 4). `bol\table.md` still
  names the three tools; it was not reworded.
- **Tests that had to change:** `fightBoard.test.ts` and `fightUi.test.ts` (they speak the old shapes through
  `tests\helpers\lemuriaFight.ts`; what they expect is unchanged except the three meant differences above),
  `tableFight`, `tableGoBack`, `store` (boards, clicks and the evening message in the new shape), `systems`,
  `books`, `diceSchema`, `rulebooks` (packs are format 4). New: `lemuriaFightGolden`, `talesScene` and the helpers
  `lemuriaFight.ts`, `lemuriaFightScript.ts`.

## Stage 2b: what changed

Branch `claude/stage-2b-dice`. How it works is in `DEVELOPING.md` ("Dice from the pack"). In one sentence: the Table
no longer knows what a "Task Roll" or a "d6H" is; the game's pack lists its rolls, and the tray, the roll cards, the
lines the GM reads and the GM's dice tool are made from that list, with three kinds of dice (sum, Fate, pool).

- **The Lemuria pack was changed, data only:** `bol\system.json` is format 3, version 1.3.0, and has a `dice` part
  (the Task Roll with bonus and penalty dice and its two special results, the four damage dice, the pairs of the
  Fight row, the examples of the GM's tool, word for word what the code held). No prose was touched. It was changed
  in the branch's last step, together with the build, because the shortcut reads the pack live. After the merge,
  copy it to the installed chat skill (`~/.claude/skills/tabletop-game-master/systems/bol/`).
- **Lemuria is held still by three records** made with the old code: 292 player rolls, 80 GM rolls, the tool, the
  round lines and an evening (`lemuria-dice.golden.json`), the markup of the roll cards and of the tray (byte for
  byte). Meant differences: a roll now carries `roll` (the id of the pack's roll); a damage die the game does not
  have is refused inside as "not a roll" (the player reads the same sentence as before).
- **The made-up game** (`tests\fixtures\packs\tales`) has a pool as its main roll (limit, sixes rolled again, a
  glitch flagged), a Fate roll with a ladder, and two plain dice. `talesDice.test.ts` plays it on the whole Table.
- **Decided while building:** only the main roll takes numbers of the sheet (`adds`); a pool has no modifier;
  beside a pool the other rolls get no number from the tray; what does not fit together in a pack's dice is refused
  when the pack is read. The dice tray stays inside the player's box (moving it is stage 3).
- **Not built, on purpose:** a roll that follows another and costs something (a reroll for a point, an invoke):
  its own pull request, next. A size control for a pool that is not the main roll. Numbers of the sheet for other
  rolls than the main one. Dice of several sizes in one roll.
- **The review** (five reviewers, each finding checked by another) found 22 things in 9 groups, all in what a pack
  could say that the Table then did wrong or ignored, plus two on screen (beside a pool the other rolls took the
  pool's size as their modifier; a pool's card did not name the limit). All fixed and tested; none touched Lemuria.
- **Tests that had to change:** `dice.test.ts` and `diceUi.test.ts` (rewritten: requests name the pack's roll, the
  functions take the pack's dice), `tableDice`, `tableGoBack`, `goBack`, `gallery`, `store`, `storeScene`
  (requests and rolls in the new shape), `eveningStore` (what a saved roll may be: up to 100 dice, 700 characters,
  a `roll` name), `systems`, `books`, `rulebooks`, `distCheck` (packs are format 3 with `dice`; the unknown-entry
  probe is now "magic"), `talesTable` (the made-up pack has dice). New: `diceEngines`, `diceSchema`, `talesDice`,
  `lemuriaDiceGolden`, `rollCardGolden`, `diceTrayGolden` and the helpers `lemuriaDice.ts`, `render.ts`.

## Follow-up rolls: what changed

Branch `claude/stage-2b-followups`, on top of stage 2b. How it works is in `DEVELOPING.md` ("Follow-ups"). A pack
may name things a player can do to a roll that still waits in their box: add a number, roll fate dice again, roll
a pool's misses again, each with a cost on the sheet. Lemuria's pack names none, so nothing changes for Lemuria
(its waiting rolls have the same markup as before; looked at on screen). The made-up game has four.

- New message `rollAfter`; a roll may carry `after` (the step, and the roll as it stood before).
- Paying is refused while the GM is answering, like a click on a number. A roll that was paid for cannot be taken
  back. Going back in time gives the payment back and takes the step off the roll.
- No test had to change. New: `followUps.test.ts`.
- **Owed before the Fate pack (stage 4):** a follow-up on a roll that has already gone out with a round. Fate's
  order of play has the GM name the opposition first and the players invoke after that; today a follow-up is only
  for a roll that still waits in the box.
- No pack of a real game was touched.

## Stage 2a: what changed

Branch `claude/stage-2a-sheets`, started from `claude/stage-6-rulebooks`. How it works is in `DEVELOPING.md`
("Sheets from the pack"). In one sentence: the Table no longer knows what "Lifeblood" is; the game's pack says
which lines of a character's block in `party.md` are live numbers, groups of named numbers and lists.

- **`shared\sheet.ts`**: the schema of a pack's `sheet` (five kinds of tracker: pool, counter, boxes counted or
  ticked, slots, tags; rating groups; lists; status words) and the types a sheet is read into.
- **`server\sheet\lines.ts`, `read.ts`, `edit.ts`**: the "Key: value" pairs of a block with where each value
  stands, one small reader per written form, and `changeTracker`, which changes one number or one box and nothing
  else. They replace the readers in `server\saga\party.ts`, all of `server\partyEdit.ts` and the page's own reading in
  `web\sheet.ts` (the page reads nothing any more; the server sends what it read).
- **`system.json` is format 2** and must have `sheet`. A format-1 pack is refused as made for an older Table.
  **The Lemuria pack was changed for this** (`GMSkill\systems\bol\system.json`: `format` 2, `version` 1.2.0, the
  `sheet` part; no prose). That is data the Table reads, not a wording the GM is given; it was treated as covered
  by "build the whole plan", like the pack's `books.json` in stage 6. The installed chat skill
  (`%USERPROFILE%\.claude\skills\tabletop-game-master`) was not re-copied; chats do not read `system.json`.
- **Protocol**: `Hero` carries `trackers`, `ratings`, `lists`, `rest`, `penalties`, `plain` and `description`
  instead of `lifeblood`, `heroPoints`, `attributes`, `combat`, `careers` and `fields`. The page's click is
  `{ type: "tracker", laneId, tracker, change }` (was `heroStat`). The evening message has `blankTrackers`, the
  game's numbers as dashes for a player without a character. What the GM is told about a click is unchanged
  (the ids `lifeblood` and `heroPoints` keep saved evenings' untold changes valid).
- **Page**: `web\components\Trackers.tsx` draws a tracker on the closed box (`BoxTracker`) and on the open sheet
  (`SheetTracker`); `LaneStats` and `SheetModal` use them. A box with more than two plain numbers gets the class
  `is-many` (its row may wrap, its buttons stand beside the numbers). Lemuria's two pools keep their markup.
- **The speech filter** takes its status words from the pack (`statusPattern` in `server\voice\speechFilter.ts`).
- **The heading rule**: text after `(player: X)` is a description shown on the sheet, no longer part of the title.

**Lemuria is unchanged, and this is how it is held:** before the old readers were removed, what they made of
thirteen made-up sheets was written down (`tests\fixtures\lemuria-sheets.golden.json`: numbers, sheet window, the
whole file after seven clicks per character). `tests\lemuriaGolden.test.ts` holds the general reader to that
record and lists the six differences that are meant: the sheet window now shows numbers with a sign and a rank
before a semicolon (the dice already used them), a line of numbers without any number is shown among the other
lines, numbers of three or more digits are read, and a byte order mark at the start of the file no longer makes
its `# Party` title a table rule. On the owner's three real `party.md` files (ten characters) a read-only
comparison of old and new code (355 comparisons: names, numbers, sheet window, every click's file byte for byte;
only counts were printed) found one difference, on three characters, and it is meant: **a list written with
commas that has a semicolon inside a bracket was shown as one long bullet and is now shown thing by thing**
(same letters, more bullets). Everything else is the same on those files.

**More meant differences, on sheets written in other ways** (found by the review; the record has no sheet for
them, so `lemuriaGolden.test.ts` pins each in its last test): a list line written twice is gathered (before: only
the last line); another line written twice is shown twice (before: once, with the last value); careers written
without commas are all known to the dice and the sheet (before: the dice knew only the first); a tab between two
pairs, or a `Key:` with nothing after it at a line's end, starts a pair of its own; a line whose name has letters
outside a to z is shown; Lifeblood written with the real minus sign is read; a Lifeblood or Hero Points line that
is no number pair shows what is written on the open sheet (before: a dash; the closed box still shows a dash); a maximum that goes on as a decimal or a group of digits
(`13/15,5`) makes the line one the GM keeps (before: read as 13/15); a
byte order mark right before the first character's heading no longer hides that character; words after the player
note are a description, no longer part of the name. For that last one, an evening saved before 2a finds its
character again by the player's name when it is taken up again (`matchLanes` with `lostToo`: a lane whose
character is not in `party.md` under its saved name takes the character of its player that no lane has;
`tests\tableFolders.test.ts`). Known and left: conditions saved under the old name do not move with it. Also
known: a careers line that mixes both ways (`Barbarian 2 Hunter 1, Thief 1`) shows only the first career of each
comma part on the open sheet, as the dice always read it (before: the sheet showed all three).

**Decided in 2a, to know for later:**

- Limits bind clicks only, never reading. A number written beyond its limit is shown as written.
- A tracker's `id` is its lasting name (in clicks and in what the GM is told): never change one in a played pack.
- On the open sheet, boxes can always be changed; a pool or counter that stands on the closed box is only shown
  there (Lemuria's sheet stays as it was); one that is not on the box gets its buttons on the sheet.
- Deferred, with a note in `DEVELOPING.md`: overflow between tracks, a character's own penalty shift, a split rule
  per list, ratings with a note (Shadowrun's specialisations), tag labels, players editing slots, drones, the
  short-name rule (" of ") as a pack setting.
- Two questions for the owner, not asked yet (neither blocks anything): whether Lemuria's Lifeblood and Hero Points
  should also get buttons on the open sheet, and whether Tab should reach the numbers on the boxes (today they are
  for mouse and touch; the keyboard's way is the open sheet).

**Tests that had to change** (also listed in the pull request): `party.test.ts`, `sheet.test.ts`,
`tableFight.test.ts`, `tableGoBack.test.ts`, `table.test.ts`, `tableDice.test.ts`, `dice.test.ts`,
`diceUi.test.ts`, `fightUi.test.ts`, `gallery.test.ts`, `goBack.test.ts`, `store.test.ts`, `storeScene.test.ts`
and the speech filter's tests (new shapes and the new message, no change in what is expected of Lemuria);
`systems.test.ts`, `books.test.ts`, `rulebooks.test.ts` (their made-up packs are format 2 with a `sheet`);
`partyEdit.test.ts` is gone, its cases are in `sheetEdit.test.ts`; `lemuriaGolden.test.ts` now reads the record
instead of writing it. New: `sheetSchema`, `sheetRead`, `sheetEdit`, `sheetUi`, `talesTable` and the made-up pack
`tests\fixtures\packs\tales`.

## Stage 6: what changed

Branch `claude/stage-6-rulebooks`. How it works is written up in `DEVELOPING.md` ("A pack may name its rulebooks",
"The Rulebooks page", "What the GM gets") and for the owner in `table-app\README.md` ("Your rulebooks") and in Help.
In short:

- **A pack names its books** in `books.json` (title, edition, a line that says which printing is the right file,
  the PDF's number of pages, and how PDF pages map to printed pages). Lemuria's pack names one: the Mythic+ book,
  234 PDF pages, printed page 1 on PDF page 3. The pack's version went from 1.0.0 to 1.1.0. No prose of the core
  or the pack was touched.
- **The Rulebooks page** (a button on the start page): the owner says which PDF in `Rules` is which book. The
  choice is in this PC's `settings.json`. The Table reads the PDF in the program (`unpdf`, 3.4 MB, MIT, carries
  PDF.js; nothing is installed, nothing leaves the PC) and writes one small text file per page into
  `Rules\.text\<game>\<book>`.
- **The GM** gets the page folders of the books that are ready for the game being played, read-only, and one more
  rule in the Table's notes (how pages are named, when to look things up, name the page, never paste the page).
  It is no longer given the `Rules` folder itself. With no book chosen the notes are what they were.
- **Refused, each with a plain sentence:** another printing (wrong number of pages), a scan, an unreadable PDF, a
  file outside `Rules`, and any change while an evening is running.
- **A chosen book that is not at hand** when an evening starts (there is no up-to-date text copy of it: the PDF
  was moved or replaced, the text was deleted, or it is still being read) is said in one notice, and the GM rules
  from the pack's summary that evening.
- **The licences** of `unpdf` and of what it carries are written into `THIRD-PARTY-NOTICES.txt` when a Setup is
  built (`scripts\notices.mjs`), and a Setup without `unpdf` is refused (`scripts\distCheck.mjs`).

**The text copy is the owner's copyrighted book.** `Rules\` is git-ignored, the copy is in no backup and no Setup,
and nothing of it may be pasted into the repository, a doc or chat. The owner has not chosen a book on their real
Table yet: that is theirs to do on the Rulebooks page (the file whose name starts with `ilide.info`).

**The skill for ordinary chats** (`%USERPROFILE%\.claude\skills\tabletop-game-master`) is still the stage-1 copy.
Copy the folder again once this stage is merged (the pack then has `books.json` and version 1.1.0).

### How stage 6 was checked

- Type check clean, all tests pass (see `STATUS.md` for the count), `npm run build` passes.
- Live on a throwaway work folder holding copies of the owner's two Lemuria PDFs, with the real Claude: the page
  refused the 103-page edition and took the 234-page one (234 page files and the stamp). A new evening was then
  asked, out of character, a rules question that the pack's summary leaves out: the GM searched the book's folder,
  opened two page files and answered in its own words with the printed pages, which match the book. Done twice:
  on the single skill before the switch, and on the core and pack after it.

### What the stage-6 review changed

Four reviewers read the stage, each checked by a skeptic: 32 findings, 27 confirmed, all small. All 27 are fixed,
each behaviour fix with a test. The ones worth knowing:

- **Nothing changes under a running evening.** A choice begun just before an evening started used to finish during
  it and swap the pages under the GM. The rulebooks now ask again right before the pages change places.
- **The swap is safe.** The old copy is moved aside, not deleted first, and moved back when the new one cannot be
  put in place; a folder held for a moment is tried again; what a cut-off reading left behind is cleared.
- **Taking a book away waits its turn**, so a book taken away while it is still being read does not come back.
- **A choice that cannot be saved is not made** (it used to say "is now ..." and be forgotten at the next start).
- **Looking twice reads once**, and a file that cannot be the book is not read again at every opening of the page.
- **The GM's notes** say that the skill's printed page numbers are used as they stand (the Lemuria pack says "add 2
  in the PDF file", which is not true of the page files), and that a book's folder may be named in a search.
- **The page:** an answer that arrived while the page was closed is shown on reopening; an earlier refusal goes
  away when something new is asked for; the page asks again when contact with the Table is back; long file names
  wrap.
- **Not changed, on purpose:** the pack's own "add 2" sentence (the pack is the owner's to change); keeping Tab
  inside the dialogs (one change for all three dialogs, not a rulebooks one); the three older "black window"
  sentences in `table.ts` and `goBack.ts`.

Also checked after the review, because the first live run was on a folder that is no git repository: the GM's
Grep and Glob find the page files when the working folder is a git repository whose `.gitignore` has `/Rules/`,
as the owner's has (a throwaway repository, the real Claude, the search results read from the GM's own log).

**A second check of the fixes** (three reviewers, each finding checked by a skeptic) confirmed 12 more points, one
of them medium, the rest small. All are fixed, with tests:

- A choice is kept and taken back inside the book's own turn, and only that book's entry: it is never held while
  the Table waits for a held folder (an evening that began then got no book), and a book taken away right behind a
  failing choice stays away.
- A choice that an evening overtook is answered with a sentence of its own and is also said at the table, where
  the owner is by then (it used to be shown, out of place, when the page was opened after the evening).
- A page that looks while another window has a book read is told when the reading is done ("Reading…" used to
  stay).
- The answers on the page keep counting after Quit, so one that arrives while the page is closed is still shown.
- The evening's notice gives a reason that holds in every case (the Table has no up-to-date text of the book).
- A search that names a folder around a book's pages is told which folder to name.

**A last look at those fixes** (two reviewers, each finding checked by a skeptic) found seven small points, all
fixed: a choice that could not be taken back at once (the settings file refused the write) is taken back at the
next step, and the answer says so when it cannot be; a page that looks is told when every reading is done, also
one asked for while it waited; the line about an overtaken choice is kept in the evening's record (`Table.note`)
and has a wording of its own when the file is the one the book already has; one test that did not prove what its
name said was sharpened; the README no longer promises that opening the page always makes the text again.

## Stage 1: what changed

Branch `claude/stage-1-rule-packs`, started from the stage-0 branch. How packs, `campaign.json` and the GM's
instructions work is written up in `DEVELOPING.md`, "The GM skill and the games' packs". In short:

- **The skill is split.** The single Lemuria skill became the core for every game (`GMSkill\SKILL.md` since the
  switch, `SKILL.new.md` before it) and the Lemuria pack (`GMSkill\systems\bol`). Text was moved, not rewritten:
  a program proves that each of the 490 passages of the old skill is in exactly one new file, word for word, except
  31 listed ones (`docs\skill-split.md`, made by `table-app\scripts\check-skill-split.mjs --notes`).
- **The Table reads the pack.** Its notes for the GM take the game's words and three passages (the GM's rolls, the
  players' rolls, fights) from the pack. For Lemuria the notes are byte for byte what they were
  (`tests\tableNoteGolden.test.ts`, made from the program before the change).
- **A campaign says which game it is** in `campaign.json`. No file means Lemuria; an unreadable file never means
  any game. New campaigns get the file; nothing is written into the owner's existing sagas.
- **Two ways the GM gets its instructions**, decided by what `GMSkill\SKILL.md` is (`server\gm\skill.ts`). The old
  single skill: exactly as before. The core: core and pack handed over as text, Claude's skills off for the GM.
- **Backups and the Setup** take the whole skill folder (`server\saga\backup.ts`, `scripts\skillCopy.mjs`).
- **The start page** shows a campaign that cannot be played with the reason, and a pack with a mistake.

### The switch (made 2026-12-06, on the owner's word)

The owner was shown the new core, the pack and the 31 passages (a Claude Doc:
https://claude.ai/artifact/BjAgAc6NrwiHfUSCXHUZpa) and said "replace the old skill". What was done, as the last
commit of the stage-1 branch:

1. `GMSkill\SKILL.new.md` replaced `GMSkill\SKILL.md` (the old text stays in git, commit `b4a397b`). There is no
   `SKILL.new.md` any more.
2. The folder (`SKILL.md` and `systems\`) was copied to `%USERPROFILE%\.claude\skills\tabletop-game-master`, for
   ordinary chats, and to the git-ignored build copy `table-app\gm-skill`. The old installed skill
   (`%USERPROFILE%\.claude\skills\barbarians-of-lemuria-dungeon-master`) was removed, after a comparison showed it
   was byte for byte the text of commit `b4a397b`. **Still the owner's to do:** remove the plugin of the same name
   in the Claude app (a second copy of the old skill, which ordinary chats still offer beside the new one).
3. The split check stays a test: it reads the single skill from git now, so a later edit cannot quietly drop one of
   its rules (`tests\skillFolder.test.ts`; a passage reworded on purpose goes into
   `scripts\skill-split-exceptions.json`).
4. Checked after the switch: the split check (490 passages, 31 exceptions, 0 problems), the type check, 1147 tests,
   `npm run build`, and one throwaway evening on the real skill folder with the real Claude (the opening, then one
   round of a fight with a roll from the Table's dice: the fight came up on screen with the rabble as one group).

The copy for ordinary chats is not kept current by anything: when a merged stage has changed the skill folder (a new
pack, a list of books), copy it again (`copySkill` in `table-app\scripts\skillCopy.mjs`).

Saved evenings of the owner's sagas were begun with the old skill. Resumed after the switch, the GM still remembers
the old skill's text from that conversation and gets the new one as well. Tried live on a throwaway evening before
the switch: it carried on without trouble (see below). The two texts say the same things, since one was cut from
the other.

## Stage 0: what changed

Branch `claude/stage-0-find-sagas`. The owner had moved the sagas into `Campaigns\` and put rulebooks into `Rules\`.
The Table used one folder for three jobs (the GM's working folder, the place where the sagas are, everything the GM
may read), so it listed no sagas any more, and its backups were empty.

- **Three places** (`server\paths.ts`): the working folder stays what it was, so Claude still finds the saved
  evenings. The sagas are looked for in `Campaigns` inside it when that folder exists, otherwise in the working
  folder as before (every other PC). The rulebooks are `Rules` inside it.
- **The GM's reach** (`server\gm\permissions.ts`, `GmAccess`): only the saga being played (read and write), its skill
  and the rulebooks (read). No other saga, nothing else in the project.
- **Saved evenings from before the move** are told once where the folder went (`server\table.ts`, `movedLine`);
  the saved evening remembers the path the GM was last told (`campaignPath` in `table-state.json`).
- **Lost memory** (`server\gm\gm.ts` `lostMemory`, `server\table.ts` `sendToGm`): when Claude no longer has the
  conversation of a saved evening, the Table clears the link, shows one notice and has the GM open with a recap.
  The same happens in the middle of an evening; the players' round is then sent again after the recap.
- **Backups** (`server\saga\backup.ts`): read the campaigns place; hold the whole project's history as
  `code\project.bundle`; make no file at all when no sagas are found, so an empty backup can never push a good
  one out.
- **Strays:** a saga lying directly in the working folder while `Campaigns` exists is named on the start page with
  where to move it (`Table.straySagas`, sent as `strays` with every list of sagas), and backups pack it too.
- **For the GM, Claude's automatic notes and its view of git are off** (`server\gm\gm.ts`, `settings`). Tried live:
  without this, the GM was shown the branch, the names of changed files (saga files) and the developer sessions'
  memory index, because the working folder is also the repository.
- **Git:** the saga move is its own commit (148 files renamed, none changed). `.claude\launch.json` is no longer in
  git (it stays on this PC; a copy is beside Claude's memory files).

## How stage 1 was checked

- Type check clean, all tests pass (see `STATUS.md` for the count), `npm run build` passes.
- **Three live evenings on throwaway folders, with the real Claude**, all on the same small test saga
  (two heroes, a fight against six rabble and a villain):
  - *Before:* the stage-0 program with the single skill that was installed then. The reference.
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
- **The GM cannot make a folder where one of the Table's files belongs** (`server\gm\permissions.ts`): a path that
  runs through `campaign.json`, `fight.json`, `cast.json` or `undone.md` inside the saga is refused. A folder
  called `campaign.json` would have locked a saga until the owner removed it by hand.
- **The start page can look again.** When a pack or a `campaign.json` was wrong and has been put right, the page
  asks the Table again on its **Look again** button and whenever its window is come back to. Before, only a
  reload did. Its rules (Start off, no Resume, whose heroes may come along, which campaign is picked first) are
  now in `web\setupRules.ts`, with tests; a pack's mistake stands once at the top and its campaigns point to it.
- **A Setup is not built with a pack the Table would refuse** (`scripts\packCheck.mjs`, in prepare-dist before
  the long build and in check-dist on what was packed).
- **Making a campaign** (`server\saga\campaigns.ts`): `campaign.json` is written before `party.md`, and a campaign that
  could not be made leaves no folder behind. The pack's text is read before the folder is made.
- **Smaller things:** the core is known by its name also when the line is written in quotes or with a comment
  (`server\gm\skill.ts`); a pack's name and its words for the notes must be one line, and no file may be named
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

- **The GM's gate** (`server\gm\permissions.ts`): look-alike letters no longer open a twin folder; names ending in a
  dot or a space and `name:stream` spellings are refused; the GM cannot write `CLAUDE.md`, `.claude` or
  `.mcp.json` into its saga. See "How folder names are compared" in `DEVELOPING.md`.
- **Lost memory and the move** (`server\table.ts`, `server\gm\gm.ts`): the line about the moved folder and the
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
  `dist\`). The stage-2c branch (`claude/stage-2c-scenes`: stage 2b, follow-up rolls and fights as scenes) is checked out and was built on 2026-12-06, so the shortcut runs that (sheets, dice and fights read
  from the pack; Lemuria looks and plays as before, except that the fight strip of a narrow window can be opened), and that is what the owner plays on until another branch is checked out and built. **The build and the Lemuria pack now go together:** this build needs `bol\system.json` of format 4 (with `dice` and `scene`), and an older build refuses that file. So after checking out another branch or `main` before 2c is merged, run `npm run build` at once, or the shortcut cannot start a Lemuria evening. A `fight.json` written by this build is not read by an older one (it is set aside, and the evening goes on without the fight on screen). Since the switch that means the core and the Lemuria pack: the same rules as before, cut into two
  texts, and the Table's notes word for word what they were. After changing code, run `npm run build`, or the shortcut still runs the older build. `main`
  has the sagas in `Campaigns\` since stage 0 was merged (2026-12-06); never check out a commit from before that
  (`b4a397b` or older), which would move them back out of `Campaigns\`.
- **Never judge the Table's real settings from inside a Claude session in the desktop app.** The session sees a
  private, stale copy of `%APPDATA%\Lemuria Table`. The owner's real backups are in
  `Documents\Lemuria Table Backups`.
- **A test Table needs its own backup folder** (see "Testing safely" in `DEVELOPING.md`).
- **Backups are about 190 MB each now** (was about 95), because the project's history holds the sagas' pictures.
- **Claude's 30 days** were left alone; the recap is the way out. Lengthening them would mean changing the owner's
  own Claude settings.
- Heredocs in the Bash tool halve backslashes. Write Windows paths in tests with the Edit tool.

## Still open from before the overhaul

- The Setup.exe in `Installer\` is `The Table Setup 2.0.0.exe` (stage 7, built from `claude/stage-7-setup`).
- The older open items are in `STATUS.md`.
