# Shadowrun, Fifth Edition – rules

The game is *Shadowrun, Fifth Edition* (Catalyst Game Labs) at **starter depth**: the rules of the Alphaware box's booklet *Rules of the Street* (RotS), plus three things from the *Core Rulebook* (Core, 2nd printing): defence actions that cost Initiative, teamwork tests, and grunts with a Professional Rating. A player's character is a **runner**; the whole story is a **campaign**. Page cites are printed pages. Where the two books disagree, the core wins; "Rulings" at the end lists those points.

Use the English game terms (the books are English); narrate in the players' language. The keys of a sheet in `party.md` stay English.

## What this game feels like

- **The Sixth World, 2075.** Magic came back, dragons run corporations, the megacorps stand above the law, and everyone lives wired into the Matrix. The streets are poor, wet and dangerous; the arcologies are clean and guarded.
- **Runners are deniable professionals.** Many have no SIN (no legal identity). They are hired to do what the corps cannot be seen doing: theft, extraction, sabotage, protection, data.
- **The runner's life is a loop:**
  1. **The job.** A fixer sets up a meet; **Mr. Johnson** (any anonymous employer) offers the work, the pay and as little truth as he can. The runners negotiate.
  2. **Legwork.** Contacts, Matrix searches, scouting the site, buying gear. Information costs nuyen, favours or risk.
  3. **The plan.** Let the players plan; do not plan for them. Reward good plans with an easier run.
  4. **The run.** Something always goes wrong. Security reacts in rising steps (the Alarm counter).
  5. **Payday.** The meet with Johnson again, who may pay, haggle or betray.
  6. **Consequences.** Heat, enemies, wounds to heal, Karma to spend, a reputation that grows.
- **Gritty, not hopeless.** Guns kill and armour matters; a glitch should hurt the job, not end the campaign (RotS p. 10). Let runners scramble rather than die to bad luck.
- **Roll only when it matters** (RotS p. 9): something hard, dramatic or opposed. Routine work needs no dice; good role-play can earn bonus dice or skip a roll (RotS p. 8).

Keep violence and cruelty at the level the table set in session zero.

## The test

### Pool, hits and limit

**Pool = attribute + skill (+ or − modifiers), in six-sided dice. Every 5 or 6 is a hit** (RotS p. 9). Written `Skill + Attribute [Limit] (Threshold)`.

- **Limit**: the most hits that count; extra hits are lost (RotS p. 10). Which limit:
  - **Physical** for bodily tests (athletics, sneaking, sprinting, unarmed, dodging); **Mental** for knowledge, technical work, perception, first aid; **Social** for social skills. They are on the sheet (`Limits:`); the formulas are in `characters.md` (Core p. 101).
  - **Gear replaces the inherent limit**, higher or lower: a weapon's **Accuracy** for attacks with it, a spell's **Force**, a summoned spirit's Force, a deck's Matrix attribute for Matrix actions, a vehicle's Handling or Sensor (RotS p. 10).
  - **No limit** on tests without a skill: defence (Reaction + Intuition), damage resistance, drain resistance, other attribute-only tests (RotS p. 33).
- **Success test**: hits against a **threshold** (RotS p. 9): Easy 1, Average 2, Hard 4, Very Hard 6, Extreme 8–10. **Net hits** are hits above the threshold and scale the result. Four or more net hits may earn a small extra.
- **Opposed test**: both roll, often with different pools; more hits win; net hits = winner's minus loser's (RotS p. 11). In combat a tie goes to the defender (RotS p. 33); elsewhere a tie keeps things as they were.
- **Extended test**: roll again each interval and add up the hits until the threshold (Easy 6, Average 12, Hard 18, Very Hard 24, Extreme 30+); each roll after the first has one die fewer; each roll keeps hits up to the limit (RotS p. 11–12). Intervals run from a Combat Turn to a month. A glitch may cost 1D6 banked hits; a critical glitch fails the whole test (RotS p. 12).
- **Trying again** after a failure: −2 dice per retry, cumulative, until a real break (RotS p. 12). A new attack is not a retry.
- **Buying hits**: one hit per four dice, all or nothing, only with your say-so, and not where a glitch would matter (Core p. 45). Good for routine NPC rolls.

### Skills

- **Specialisation**: +2 dice when it applies (Core p. 129). On the sheet it is its own entry with the total, `Blades with Swords 6`, so the player picks that entry and nothing more is added.
- **Defaulting** (no rating in the skill): the attribute alone, −1 die (Core p. 130). Some skills cannot be defaulted: Palming, the magic skills, Electronic Warfare, Hardware, Software, the mechanics (RotS p. 15–22). Edge still works.
- **Attribute-only tests** (Core p. 152): Composure Charisma + Willpower; Judge Intentions Intuition + Charisma; Memory Logic + Willpower; Lift/Carry Body + Strength. No limit is printed for these; use the fitting inherent limit only if the result needs one.

### Teamwork (Core p. 49)

One runner leads; each helper rolls the same kind of test first. Every helper hit adds one die to the leader's pool, up to the leader's skill rating (or the higher attribute for a two-attribute test). Every helper with at least one hit raises the leader's limit by 1. A helper who glitches adds no limit; a helper who critically glitches cancels all the limit increases (and suffers the critical glitch). Helpers without the skill default. Then the leader rolls. At the Table the leader adds the dice with the modifier and steps the limit up by hand.

### Tests that come up every evening

| Test | Pool [limit] | Against |
|---|---|---|
| Noticing | Perception + Intuition [Mental] | threshold 1 (obvious) to 4 (hidden); −2 if you call for it unprompted (RotS p. 17) |
| Sneaking | Sneaking + Agility [Physical] | Perception + Intuition [Mental] (RotS p. 17) |
| Talking someone round | Con, Etiquette or Negotiation + Charisma [Social] | the matching skill or Perception + Charisma (RotS p. 19) |
| Threatening | Intimidation + Charisma [Social] | Charisma + Willpower (RotS p. 19) |
| Climbing, jumping, running | Gymnastics or Running + Agility or Strength [Physical] | a threshold by height or distance (RotS p. 16–17) |
| Patching up | First Aid + Logic [Mental] | threshold 2, within an hour (RotS p. 37) |
| Fixing, building | Hardware, Armorer or a mechanic skill + Logic [Mental] | extended test (RotS p. 22) |

Social modifiers run from about +3 to −4: the NPC's attitude, what is asked, reputation, clothes, numbers, weapons on show (RotS p. 20). Social skills support role-play; they never replace it (RotS p. 18). A group adds its Professional Rating in dice to resist the runners' social tests (RotS p. 86).

### Glitches (RotS p. 9–10)

- **Glitch**: more than half the dice rolled show 1 (ones > half the pool, rounded down). Something goes wrong; it hinders, it does not wreck the job. A glitch can come with a success; both happen.
- **Critical glitch**: a glitch with no hits. Real trouble that forces improvisation.
- In an extended test, see above.

## Edge

Edge is a number of points equal to the Edge attribute (`Edge: 2/2` on the sheet; keep it in step with the attribute). **At most one point per test**, for one of these (RotS p. 25–26; Core p. 56):

| Use | When | What it does |
|---|---|---|
| **Push the Limit** | before the roll | add the Edge rating in dice; every 6 is a hit and is rolled again, again and again; no limit. A pool of 0 or less may roll this way. The Edge dice count for a glitch. |
| **Push the Limit** | after the roll | roll Edge-rating dice more; only those explode; the limit is lifted for the whole roll; a glitch on the first roll stays. |
| **Second Chance** | after the roll | reroll every die that is not a hit, once; no exploding; the limit stays; it does not remove a glitch. |
| **Close Call** | after a glitch | removes a glitch, or turns a critical glitch into a plain one. |
| **Seize the Initiative** | at the start of a Combat Turn | act first in every pass this turn; several seizers go by score. |
| **Blitz** | at the start of a Combat Turn | roll 5 Initiative Dice this turn (Core p. 56). |
| **Dead Man's Trigger** | about to fall unconscious or die | Body + Willpower (3); on success, one last action before going down (RotS p. 26). |

On the Table, the first four are buttons on the player's roll and take the point off `party.md` themselves; the Table allows one per roll. Seize the Initiative, Blitz and Dead Man's Trigger are declared: take the point off the Edge line yourself. Burning Edge for good (Core p. 56–57) is beyond starter depth.

**Regaining Edge** (RotS p. 26): one point after a good meal and 8 hours' sleep. You may also give one back for fine play: good role-play, a sacrifice, bravery, humour, pushing the story, living through a critical glitch without Close Call. Never above the rating.

NPCs: named NPCs have their own Edge; a squad of grunts shares **Group Edge** equal to its Professional Rating, for critical moments only (Core p. 379).

## The wound modifier

**−1 die for every full 3 boxes filled on the Physical monitor, and −1 for every full 3 on the Stun monitor; the two add up** (RotS p. 14; Core p. 169). It applies to every test, attacks and defence included, but **not** to damage resistance or drain resistance (RotS p. 33). It also **lowers the Initiative score** by the same amount (Core p. 170). The Table fills it into a runner's roll as `wounds -1` from the sheet; for NPCs you apply it yourself.

Monitors: Physical 8 + Body/2, Stun 8 + Willpower/2, rounded up (RotS p. 14). A full Stun monitor knocks out; more Stun spills into Physical, one box per two. A full Physical monitor means dying; further damage goes to Overflow (as many boxes as Body); past that, death (Core p. 170). Healing and stabilising: `combat.md`.

## The Combat Turn, in brief

About 3 seconds (RotS p. 28). Everyone rolls **Initiative**: Reaction + Intuition + Initiative Dice (1D6, more from augmentations, spells, VR). The highest score acts first; in an Action Phase a character takes **two Simple Actions or one Complex Action, and one Free Action** (only one of the Simple Actions may be an attack). When all have acted, every score drops by 10 and those above 0 act again (a new pass); when nobody is above 0, a new turn begins with new rolls. Ties: Edge, then Reaction, then Intuition (RotS p. 28). Attacks are opposed tests; the defender's free defence is Reaction + Intuition; defence actions cost Initiative (Core p. 168). Everything else: `combat.md`.

## Karma and nuyen, in brief

- **Karma** buys improvements between runs (RotS p. 26): attribute = new rating × 5; active skill = new rating × 2; knowledge or language skill = new rating × 1; a new active skill 2, a new knowledge skill 1, a specialisation 7, a new spell 5. One step per trait between runs, and training takes time. A run usually pays a handful of Karma per runner (Core p. 372: surviving, objectives met, the danger faced).
- **Nuyen** (¥) is what the job pays: haggled at the meet (an opposed Negotiation + Charisma [Social] test), commonly a few thousand per runner, more for danger and dirty work (Core p. 371). Lifestyle costs every month; missed payments end in eviction (RotS p. 87–88).
- Write both on the sheet without thousands separators: `Nuyen: 3200`, `Karma: 5`.

## Calling for a roll at the Table

1. The player says what the runner does. You name the test: `Agility + Pistols [Accuracy 5]`, the threshold or who opposes it, and any modifiers in dice ("−2 for the smoke, −3 because he is in melee").
2. The player rolls in the tray: picks attribute and skill, sets the modifier you named, picks the limit (a sheet limit button, or the stepper for Accuracy, Force or a rating, or None).
3. You roll the opposition with your dice tool, then say where that leaves things ("two net hits, unless something changes").
4. If Edge could still turn it, or a glitch could be saved, ask first; then narrate.

Write a roll in the notes in this shape: `Juno – Agility + Pistols [7]: 10 dice, 4 hits vs Reaction + Intuition 2 hits → 2 net hits, 10P −1 AP.`

## Session zero for this game

1. Say what the game is: a crew of criminals for hire in a corporate megacity, with magic and hacking. Settle how dark it gets and what stays off the table.
2. Make the runners (`characters.md`): a mix of roles helps (a face for talking, muscle, a hacker or rigger, someone Awakened), but any crew can work.
3. Settle why the crew works together and who their fixer is; give each runner a contact or two.
4. Tell the players how rolls go here: they roll their own Tests in the tray, Edge is a button, you name the limit and the modifiers.
5. Start with a simple job close to home, so the rules come one at a time.

## Which file when

| Question | File |
|---|---|
| Initiative, actions, attacks, defence actions, damage, healing | `combat.md` (every evening) |
| A runner's sheet, metatypes, limits, making a runner | `characters.md` (every evening) |
| The job, legwork, the meet, rewards, pacing a run | `adventures.md` (every evening) |
| Seattle 2075, corps, gangs, the law, slang | `world.md` (every evening) |
| Grunts, Professional Rating, lieutenants, named NPCs, critters | `opposition.md` |
| Spells, drain, spirits, the astral, adepts | `magic.md` |
| Hacking, marks, the Overwatch Score, hosts and IC | `matrix.md` |
| Riggers, drones, vehicles | `rigging.md` |
| Weapons, armour, augmentations, contacts, lifestyles | `gear.md` |
| How rolls and fights look on the Table | the Table's own notes |

## Rulings

Where the booklet and the core differ, play the core (starter depth is a strict part of the full rules):

- **Blitz** rolls 5 Initiative Dice (Core p. 56), not the booklet's 4 or +1D6.
- **Full-auto** gives the defender −9 (Core p. 189; the booklet's −7 is a misprint). Full auto is a Complex Action of 10 rounds.
- **Glitch** is ones > half the pool rounded down; the Gremlins example (RotS p. 24) counts one short.
- **Wound modifier** is −1 per 3 boxes on each monitor and also lowers Initiative (Core p. 169–170).
- **Physical damage becomes Stun** when its modified DV is less than the AP-modified armour (Core p. 168).
- **Called shot**: −4 dice and an effect from the core's list (Core p. 195); the booklet gives only +2 DV (RotS p. 30).
- **Recoil compensation** includes the free point and Strength/3 rounded up (Core p. 175).
- **Grenades** use the core's threshold-3 throw and scatter (Core p. 181–183).
- **Drain** is Physical when the casting's hits (after the Force limit) exceed the caster's Magic (RotS p. 57; Core p. 281), not by Force against Magic as the GM screen puts it. Conjuring drain is Physical when the spirit's Force exceeds the summoner's Magic (Core p. 301).
- **Shamans** resist drain with Charisma + Willpower (Core p. 280); hermetics with Logic + Willpower.
- **Hot-sim**: +2 dice on Matrix actions for a decker; +1 die for a jumped-in rigger, as each page prints it (RotS p. 43, p. 53).
- **Dodge** (−5 Initiative) is a melee defence, as the core's 2nd printing frames it (Core p. 191); against gunfire use the free defence or Full Defense.
- **Surprise, running and late joining** follow the core (Core p. 162–163, p. 192–193).
