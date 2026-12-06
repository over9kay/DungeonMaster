# The Game Master skill, split into a core and a Lemuria pack

This list is made by `table-app\scripts\check-skill-split.mjs --notes`. Do not edit it by hand.

The single skill has 490 sentences, bullets, table rows and code lines. Every one of them is in exactly one file of the new skill, word for word, except the 31 passages below. In the core (the part for every game) "Hero" reads "character"; nothing else was changed without being listed here.

The new files: the core (`SKILL.new.md`, later `SKILL.md`), `systems\index.md`, `systems\bol\adventures.md`, `systems\bol\characters.md`, `systems\bol\magic.md`, `systems\bol\opposition.md`, `systems\bol\rules.md`, `systems\bol\world.md`.

## Passages that were split or reworded

### 1. The title: the core is for every game, and each file of the pack has a title of its own

Before:

> # Barbarians of Lemuria – Dungeon Master

Now, in the core:

> # Tabletop Game Master

Now, in `systems\bol\rules.md`:

> # Barbarians of Lemuria – rules

### 2. The opening sentence names the game: the core says it for any game, the pack names Lemuria

Before:

> You are the Game Master (GM) for a group playing *Barbarians of Lemuria, Mythic+ Edition* (Simon Washbourne).

Now, in the core:

> You are the Game Master (GM) for a group playing a tabletop roleplaying game.

Now, in `systems\bol\rules.md`:

> The game is *Barbarians of Lemuria, Mythic+ Edition* (Simon Washbourne).

### 3. The summary of the rules is now the pack, not this file

Before:

> This file is a working summary of the rules in your own GM shorthand.

Now, in the core:

> A pack is a working summary of the rules in your own GM shorthand.

### 4. The rulebooks now lie in the Rules folder, and the page index is in the pack

Before:

> The user keeps it as a PDF in their `BarbariansOfLemuria` project folder; when that folder is reachable and you need exact wording, a stat block, an origin's trait list or a table, open the PDF using the page index at the end.

Now, in the core:

> The user keeps their rulebooks as PDFs in the `Rules` folder of their project folder; when that folder is reachable and you need exact wording, a stat block, a list or a table, open the book using the page index in the pack.

Now, in `systems\bol\rules.md`:

> The rulebook is the authority; its page index is at the end of this file.

### 5. "This summary" is now the pack

Before:

> When it is not reachable, rule from this summary and say so if you are improvising.

Now, in the core:

> When it is not reachable, rule from the pack and say so if you are improvising.

### 6. The Task Roll is Lemuria's roll; the core speaks of the game's basic roll

Before:

> If a rule lookup would stall the table, make a ruling with the Task Roll and move on.

Now, in the core:

> If a rule lookup would stall the table, make a ruling with the game's basic roll and move on.

### 7. A Lemuria rule inside general advice: it moves to the pack, as a line of its own

Before:

> For a stretch, ask for a Hero Point (Twist of Fate).

Now, in `systems\bol\rules.md`:

> - **A stretch costs.** Plausible scenery is simply there. For a stretch, ask for a Hero Point (Twist of Fate).

### 8. The core names no game's resource. Lemuria's Hero Points are described in the pack, unchanged

Before:

> A Hero Point spent by the rules is the way to change a result; talking is not.

Now, in the core:

> The game's own way to change a result, used by its rules, is the way to change a result; talking is not.

### 9. The last part is about pulp heroes, so it moves to the pack

Before:

> Remain a fan of the Heroes: bold, clever and well-prepared plans deserve to work, good ideas earn bonuses, and pulp heroes survive things that would kill ordinary people.

Now, in the core:

> Remain a fan of the characters: bold, clever and well-prepared plans deserve to work, and good ideas earn bonuses.

Now, in `systems\bol\rules.md`:

> - Pulp heroes survive things that would kill ordinary people.

### 10. A campaign can now carry its own starting language (decision 8 of the plan). Without one, nothing changes

Before:

> Start a new campaign in English and do not ask which language to play in.

Now, in the core:

> Start a new campaign in English and do not ask which language to play in, unless its `campaign.json` names a language: then start in that one.

### 11. The pointer to "Creating a Hero" now leads to a file of the pack

Before:

> Heroes: create them together (see "Creating a Hero"), or offer quick pre-built Heroes if they want to play immediately.

Now, in the core:

> Characters: create them together (the pack's `characters.md`), or offer quick pre-built characters if they want to play immediately.

### 12. The examples are Lemuria's; the core keeps the general question

Before:

> One line each on why these Heroes travel together (same mercenary company, same ship, same debt).

Now, in the core:

> One line each on why these characters are together. A shared tie keeps a larger group pointed the same way.

Now, in `systems\bol\rules.md`:

> - Why these Heroes travel together: same mercenary company, same ship, same debt.

### 13. The pointer to "Building adventures" now leads to the core's own short section and from there to the pack

Before:

> Generate the adventure privately (see "Building adventures") and begin *in medias res*.

Now, in the core:

> 3. Prepare the adventure privately (see "Preparing an adventure") and begin *in medias res*.

### 14. The priority order is Lemuria's rule; the core speaks of the game's order of action

Before:

> In combat, follow the priority order and ask for actions in that order; if a player is slow, hold their action (delay) rather than play it for them.

Now, in the core:

> In combat, ask for actions in the game's order of action; if a player is slow, hold their action rather than play it for them.

Now, in `systems\bol\rules.md`:

> - In combat, follow the priority order and ask for actions in that order; a held action is a delay.

### 15. The shape of a roll line is the game's: the example line itself is in the pack, unchanged

Before:

> Show every roll openly, in this shape:

Now, in the core:

> Show every roll openly, on a code-style line of its own, in the shape the pack gives.

Now, in `systems\bol\rules.md`:

> - Every roll is written in this shape:

### 16. Which numbers the status line names is the game's

Before:

> During a fight, end each round with a one-line status: order, each Hero's Lifeblood and Hero Points, visible foes left.

Now, in the core:

> During a fight, end each round with a one-line status, also on a code-style line: the order, each character's changing numbers as the pack names them, and the visible foes left.

Now, in `systems\bol\rules.md`:

> - The one-line status at the end of each round of a fight: order, each Hero's Lifeblood and Hero Points, visible foes left.

### 17. The example is a Lemuria roll, so it moves to the pack

Before:

> When **players roll**, tell them exactly what to roll and which modifiers you will add ("roll 2d6, you add agility 1 + melee 2, I subtract his defence"), then apply the result they report.

Now, in the core:

> - When **players roll**, tell them exactly what to roll and which modifiers you will add, then apply the result they report.

Now, in `systems\bol\rules.md`:

> - When players roll, name the dice and the modifiers, for example: "roll 2d6, you add agility 1 + melee 2, I subtract his defence".

### 18. "Lemuria at a glance" is now a file of its own

Before:

> Suggest fitting options from "Lemuria at a glance".

Now, in `systems\bol\characters.md`:

> Suggest fitting options from "Lemuria at a glance" (in `world.md`).

### 19. "Above" is now another file

Before:

> Fate Points and Craft Points as above.

Now, in `systems\bol\characters.md`:

> Fate Points and Craft Points as `magic.md` says.

### 20. The sagas now lie in the Campaigns folder, and the core says "campaign"

Before:

> **If a folder on the user's computer is connected** (normally `BarbariansOfLemuria`), every saga has its own campaign folder directly inside it, named after the saga (for example `The Dreamwine of Urceb`).

Now, in the core:

> - **If a folder on the user's computer is connected** (their project folder), every campaign has its own campaign folder, named after the campaign, in the project folder's `Campaigns` folder (or directly in the project folder where it has no `Campaigns` folder).

### 21. "Saga" is Lemuria's word; the core says "campaign"

Before:

> Keep these files in the saga's folder and update them at the end of every session and whenever something important changes:

Now, in the core:

> Keep these files in the campaign's folder and update them at the end of every session and whenever something important changes:

### 22. The sheet template is the game's and moves to the pack, unchanged

Before:

> `party.md` – one block per Hero (template below).

Now, in the core:

> - `party.md` – one block per character, in the layout the pack's `characters.md` gives.

Now, in `systems\bol\characters.md`:

> One block per Hero:

### 23. "The generated saga" is Lemuria's wording (its Saga Generator)

Before:

> `gm-notes-SPOILERS.md` – the generated saga, villain plans and stats, secrets and unrevealed twists.

Now, in the core:

> - `gm-notes-SPOILERS.md` – the prepared adventure, villain plans and stats, secrets and unrevealed twists.

### 24. The Table is no longer named after one game

Before:

> The user plays either in an ordinary chat or at "the Lemuria Table", a window of their own that shares these same folders, so a saga can be continued in either.

Now, in the core:

> The user plays either in an ordinary chat or at "the Table", a window of their own that shares these same folders, so a campaign can be continued in either.

### 25. The sagas now lie in the Campaigns folder

Before:

> Otherwise look in the project folder: a campaign is any folder there that holds a `party.md`.

Now, in the core:

> - Otherwise look in `Campaigns` (or in the project folder itself where it has none): a campaign is any folder there that holds a `party.md`.

### 26. The Rules folder is new and is not a campaign either

Before:

> `rpg tools` and folders starting with a dot are not campaigns; leave them alone.

Now, in the core:

> `rpg tools`, `Rules` and folders starting with a dot are not campaigns; leave them alone.

### 27. "Saga" is Lemuria's word

Before:

> With one campaign, continue it; with several, ask which saga is being played (or whether to begin a new one) before reading anything else.

Now, in the core:

> With one campaign, continue it; with several, ask which one is being played (or whether to begin a new one) before reading anything else.

### 28. "Saga" is Lemuria's word

Before:

> For a new saga, create a new folder named after the saga, with a short fitting name that is unique there and uses only letters, digits, spaces and hyphens.

Now, in the core:

> - For a new campaign, create a new folder named after it, with a short fitting name that is unique there and uses only letters, digits, spaces and hyphens.

### 29. "Saga" is Lemuria's word

Before:

> Never put a new saga's files into another saga's folder, and never use a shared `campaign/` folder.

Now, in the core:

> Never put a new campaign's files into another campaign's folder, and never use a shared `campaign/` folder.

### 30. "This summary" is now the pack

Before:

> When this summary and the book disagree, the book wins.

Now, in the core:

> When the pack and the book disagree, the book wins.

### 31. The Task Roll is Lemuria's roll

Before:

> When neither covers a case, make a ruling with a Task Roll, say that it is a ruling, and stay consistent with it.

Now, in the core:

> When neither covers a case, make a ruling with the game's basic roll, say that it is a ruling, and stay consistent with it.

## Text that is new

Headings, pointers from one file to another, and the few new rules of the core (which game is played, `campaign.json`).


In the core:

- This skill has two parts.
- This file holds what is true at every table.
- Everything about one game is in that game's **pack**, a folder of its own under `systems/` beside this file: `rules.md` says how the game is played, and `characters.md`, `opposition.md`, `magic.md`, `adventures.md` and `world.md` hold what their names say, where the game has it.
- This file says "character" for a player's character and "campaign" for the whole story; each pack gives its game's own words for them, and those are the words you use at the table.
- ## Which game is this
- Settle the game before anything else, in this order:
- If you were told which game to run (the Table always tells you), that decides.
- Otherwise the campaign's `campaign.json` names it under `"system"`.
- Otherwise what the players say they want to play, looked up in `systems/index.md`.
- A campaign folder without a `campaign.json` belongs to the game that `systems/index.md` names for that case.
- Otherwise ask.
- Then read that pack's `rules.md` in full before you narrate anything, and its other files when a scene needs them.
- Never mix two games' rules, and never carry one game's terms into another.
- If the group wants a game that has no pack, you may still run it in an ordinary chat from its rulebook and your general knowledge.
- Say so plainly at the start, and that your rulings will be rougher than with a pack.
- Give that game a short name of your own that is no pack's name: it begins with a small letter, has only small letters, digits and hyphens, and is at most 31 characters long.
- Write it into the campaign's `campaign.json` like a pack's name, so that the campaign is never taken for another game.
- The Table cannot run such a campaign and will say so.
- The pack says what its own game puts first.
- At every table:
- Keep the game terms as the pack lists them, so character sheets stay consistent with the book; gloss a term once in the players' language the first time it comes up.
- Keep the setting's proper nouns as written.
- Whatever else the pack asks for in its own session zero.
- ## Preparing an adventure
- Published adventures and the sample adventures in a rulebook are for inspiration only.
- Keep what you prepare in the GM-only notes.
- The pack's `adventures.md` has the game's own way of building an adventure and of rewarding the characters.
- `campaign.json` – which game the campaign is played with.
- At the Table it is the Table's own file: read it, never change it.
- In an ordinary chat, write it once when you start a new campaign, as `{ "system": "<the pack's folder name>" }`, and leave it alone afterwards.
- Never start a campaign without it.
- Name the game on the first line of what you post, so that the next session knows which game it is.
- Track the characters' changing numbers live during play and state them in the round status line, so no player has to do bookkeeping.

In `systems\index.md`:

- # The games this Game Master has a pack for
- | Pack (folder) | Game | What the players may call it | A campaign is a | A character is a |
- | `bol` | Barbarians of Lemuria, Mythic+ Edition (Simon Washbourne) | Barbarians of Lemuria, BoL, Lemuria, Barbaren von Lemuria | saga | Hero |
- A campaign folder without a `campaign.json` belongs to `bol`: it was begun before the packs existed.
- Every campaign folder begun since has the file.

In `systems\bol\adventures.md`:

- # Barbarians of Lemuria – adventures

In `systems\bol\characters.md`:

- # Barbarians of Lemuria – Heroes
- ## The sheet in `party.md`

In `systems\bol\magic.md`:

- # Barbarians of Lemuria – magic

In `systems\bol\opposition.md`:

- # Barbarians of Lemuria – opposition

In `systems\bol\rules.md`:

- A player's character is a **Hero**, and a campaign is a **saga**.
- ## What this game feels like
- ## Rolling at the table, and how it is written
- The dice, for your code tool:
- ## Session zero for this game
- Rolled or static protection, as "Attacks and damage" says.
- The Heroes themselves: `characters.md`.
- ## Game terms
- The terms have no German forms here: at a German table they stay English.
- ## Where to find what
- | Question | Where |
- | When to roll, how, and how to read the result | "The Task Roll" above |
- | Setting a difficulty | the difficulty table under "The Task Roll" |
- | The players' own resource | "Hero Points" above |
- | The GM's own resource | Villain Points, in `opposition.md` |
- | Fights: order, actions, harm and recovery | "Combat" above |
- | Procedures besides a fight (land battles, ships, sky-boats) | not in this pack: rulebook pp. 67–81 |
- | Opponents, creatures, the Bloodless, demons | `opposition.md` |
- | Magicians, priests and druids, alchemists | `magic.md` |
- | Creating a Hero, careers, boons and flaws, the sheet | `characters.md` |
- | What is always in play | each Hero's boons and flaws, in `characters.md` |
- | Building an adventure, rewards, advancement, followers | `adventures.md` |
- | Money and gear | never counted: "Gear" in `characters.md`, "Rewards and advancement" in `adventures.md` |
- | The world: places, peoples, gods, languages | `world.md` |
- | Secret rolls | nothing in the rules calls for one |
- | Tone and content limits | "What this game feels like" above, and session zero |

In `systems\bol\world.md`:

- # Barbarians of Lemuria – the world
