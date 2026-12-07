# Shadowrun, Fifth Edition – rules

The game is *Shadowrun, Fifth Edition* (Catalyst Game Labs) at full depth: the *Core Rulebook* (Core, 2nd printing, errata applied) is the rule. *Run & Gun*, *Street Grimoire* and *Run Faster* are optional books the group switches on at session zero. The Alphaware box's booklet *Rules of the Street* (RotS) is a strict subset of the core; where the two differ, the core wins ("Rulings" at the end). A player's character is a **runner**; the whole story is a **campaign**. Page cites are printed pages. In the books' text copies (when the owner has added them on the Rulebooks page) the cites map to book ids: RotS `rots`, Core `core`, R&G `rg`, SG `sg`, RF `rf`.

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
- **Gritty, not hopeless.** Guns kill and armour matters. A glitch makes life harder without wrecking the job; a critical glitch forces the runners to improvise, and should rarely kill outright (Core pp. 45-46).
- **Roll only when it matters** (Core p. 44): something hard, dramatic or opposed. Routine work needs no dice; good role-play can earn bonus dice or skip a roll.

Keep violence and cruelty at the level the table set in session zero.

## The test (Core pp. 44-49)

### Pool, hits and limit

**Pool = skill + linked attribute (+ or - modifiers), in six-sided dice. Every 5 or 6 is a hit.** Written `Skill + Attribute [Limit] (Threshold)`. Round up whenever you divide, unless a rule says otherwise (Core p. 48).

- **Limit**: the most hits that count; extra hits are lost (Core p. 47). Which limit:
  - **Physical** for bodily tests (athletics, sneaking, sprinting, unarmed); **Mental** for knowledge, technical work, perception, first aid; **Social** for social skills. They are on the sheet (`Limits:`); the formulas are in `characters.md` (Core p. 101).
  - **Gear replaces the inherent limit**, higher or lower: a weapon's **Accuracy** for attacks with it, a spell's **Force**, a deck's Matrix attribute for Matrix actions, a vehicle's Handling or Sensor.
  - **No limit** on tests of one or two attributes without a skill (Core p. 47): defence (Reaction + Intuition), damage resistance, drain resistance, Composure and the like.
- **Success test**: hits against a **threshold**: Easy 1, Average 2, Hard 4, Very Hard 6, Extreme 8-10. **Net hits** are the hits above it and scale the result; four or more net hits may earn a small extra (Core p. 45).
- **Opposed test**: both roll, often with different pools; more hits win; net hits = winner's minus loser's. In an attack a tie is a grazing hit: no damage, but contact effects land (`combat.md`); elsewhere a tie leaves things as they were.
- **Extended test** (Core p. 48): roll again each interval and add up the hits until the threshold, the time runs out, or the dice do. **Each roll after the first has one die fewer**; each roll keeps hits up to the limit (Edge can lift it). The work may be set aside and resumed with the hits kept.
  - Thresholds: Easy 6, Average 12, Hard 18, Very Hard 24, Extreme 30+.
  - Intervals: Fast 1 Combat Turn, Quick 1 minute, Short 10 minutes, Average 30 minutes, Long 1 hour, Consuming 1 day, Exhaustive 1 week, Mammoth 1 month.
  - A glitch may cost 1D6 banked hits (the test fails at 0 or less); a critical glitch fails the whole test and the work is lost.
- **Trying again** after a failure: -2 dice per retry, cumulative, until the runner takes a real break (you judge how long). A new shot or swing is not a retry (Core p. 49).
- **Buying hits** (Core p. 45): one hit per four dice (round down), all dice or none, only with your say-so, and not where a glitch would matter. Good for routine NPC rolls and big vehicle Body pools.

### Skills in brief

- **Specialisation**: +2 dice when it applies (Core p. 129). On the sheet it is its own entry with the total, `Blades with Swords 6`, so the player picks that entry and nothing more is added.
- **Defaulting** (no rating in the skill): the attribute alone, -1 die (Core p. 130). Many skills cannot be defaulted (the mechanics, Palming, Locksmith, Hardware, Software, Electronic Warfare, Medicine, the magic and Resonance skills, most Pilot skills …): the list, the skill procedures and the social modifiers are in `skills.md`.
- **Attribute-only tests** (Core p. 152), no limit: Composure Charisma + Willpower; Judge Intentions Intuition + Charisma; Memory Logic + Willpower; Lift/Carry Body + Strength.

### Teamwork (Core p. 49)

One runner leads; each helper rolls the same kind of test first. Every helper hit adds one die to the leader's pool, up to the leader's skill rating (or the higher attribute for a two-attribute test). Every helper with at least one hit raises the leader's limit by 1. A helper who glitches adds no limit; a helper who critically glitches cancels all the limit increases (and suffers the critical glitch). Helpers without the skill default. Then the leader rolls. At the Table the leader adds the dice with the modifier and steps the limit up by hand.

### Tests that come up every evening

| Test | Pool [limit] | Against |
|---|---|---|
| Noticing | Perception + Intuition [Mental] | threshold 1 (obvious) to 4 (hidden); +3 when looking for it, -2 distracted (Core p. 135) |
| Sneaking | Sneaking + Agility [Physical] | Perception + Intuition [Mental] (Core p. 136) |
| Talking someone round | Con, Etiquette or Negotiation + Charisma [Social] | Con + Charisma, Perception + Charisma, Negotiation + Charisma [Social] (Core p. 141) |
| Threatening | Intimidation + Charisma [Social] | Charisma + Willpower (Core p. 139) |
| Climbing | Gymnastics + Strength [Physical] | hits give metres (Core p. 134) |
| Jumping, sprinting | Gymnastics + Agility / Running + Strength [Physical] | hits give metres (Core pp. 134, 136) |
| Patching up | First Aid + Logic [Mental] (2), needs a medkit, within an hour | net hits heal boxes (Core p. 205; `hazards.md`) |
| Fixing, building | a mechanic skill, Armorer or Hardware + Logic [Mental] | extended test (Core p. 145) |

Social modifiers run from +2 to -4 for the subject's attitude and what is asked, plus reputation, clothes, numbers and weapons on show (Core p. 140; `skills.md`). Social skills support role-play; they never replace it. A group adds its Professional Rating in dice to resist the runners' social tests (`opposition.md`).

### Glitches (Core pp. 45-46)

- **Glitch**: more than half the dice rolled show 1 (ones > half the pool, rounded down). Something goes wrong; it hinders, it does not wreck the job. A glitch can come with a success; both happen. With only a hit or two, make it worse.
- **Critical glitch**: a glitch with no hits. Real trouble that forces improvisation.
- In an extended test, see above.

## Edge (Core pp. 56-57)

Edge is a number of points equal to the Edge attribute (`Edge: 2/2` on the sheet). A runner spends it only on their own actions, **at most one point per test or action**, for one of these:

| Use | When | What it does |
|---|---|---|
| **Push the Limit** | before the roll | add the Edge rating in dice; every 6 is a hit and is rolled again, again and again; no limit. A pool of 0 or less may roll this way. The Edge dice count for a glitch. |
| **Push the Limit** | after the roll | roll Edge-rating dice more; only those explode; the limit is lifted for the whole roll; a glitch on the first roll stays. |
| **Second Chance** | after the roll | reroll every die that is not a hit, once; no exploding; the limit stays; it does not remove a glitch. |
| **Close Call** | after a glitch | removes a glitch, or turns a critical glitch into a plain one (one point only, never two). |
| **Seize the Initiative** | at the start of a Combat Turn | act first in every pass this turn; several seizers go by score. |
| **Blitz** | at the start of a Combat Turn | roll 5 Initiative Dice this turn. |
| **Dead Man's Trigger** | about to fall unconscious or die | Body + Willpower (3); on success, one last action before going down. |

On the Table, the first four are buttons on the player's roll and take the point off `party.md` themselves; the Table allows one per roll. Seize the Initiative, Blitz and Dead Man's Trigger are declared: take the point off the Edge line yourself.

### Burning Edge (Core p. 57)

A runner may **burn** a point: the Edge attribute drops by 1 for good (Karma can buy it back later). Declared: the GM handles it. Lower the Edge attribute and both numbers on the Edge line by 1 (`Edge: 3/3` becomes `2/2`, `Edge: 1/3` becomes `0/2`). Two uses:

- **Smackdown**: an action the runner is able to do (a skill they have or may default) succeeds with **four net hits**, no roll and no limit; an attack then adds 4 to the DV and the target only resists damage.
- **Not Dead Yet**: the runner survives what should kill them; the damage still lands, but a thin pulse remains for someone to stabilise. Describe how they cling on.

### Regaining Edge (Core p. 56)

One point after a good meal and 8 hours' sleep. You may also give one back for fine play: good role-play, a sacrifice, an important personal goal or objective reached, bravery or cleverness, humour or drama, the right skill at the right moment, pushing the story, living through a critical glitch without Close Call (use that last one sparingly). Never above the rating.

NPCs: named NPCs have their own Edge; a squad of grunts shares **Group Edge** equal to its Professional Rating, for critical moments only (`opposition.md`).

## The wound modifier

**-1 die for every full 3 boxes filled on the Physical monitor, and -1 for every full 3 on the Stun monitor; the two add up** (Core p. 52, p. 169). It applies to every test, attacks and defence included, but **not** to damage resistance or drain resistance. It also **lowers the Initiative score** by the same amount (Core p. 170). The Table fills it into a runner's roll as `wounds -1` from the sheet; for NPCs you apply it yourself.

Monitors: Physical 8 + Body/2, Stun 8 + Willpower/2, rounded up (Core p. 101). A full Stun monitor knocks out; more Stun spills into Physical, one box per two. A full Physical monitor means dying; further damage goes to Overflow (as many boxes as Body); past that, death (Core p. 170). Fights: `combat.md`; healing: `hazards.md`.

## The Combat Turn, in brief

About 3 seconds. Everyone rolls **Initiative**: Reaction + Intuition + Initiative Dice (1D6, up to 5D6 from augmentations, spells, VR). The highest score acts first; in an Action Phase a character takes **two Simple Actions or one Complex Action, and one Free Action** (only one of the Simple Actions may be an attack). When all have acted, every score drops by 10 and those above 0 act again (a new pass); when nobody is above 0, a new turn begins with new rolls. Attacks are opposed tests; the defender's free defence is Reaction + Intuition; defence actions cost Initiative. Everything else: `combat.md`.

## Karma and nuyen, in brief

- **Karma** buys improvements between runs (Core pp. 103-107): attribute = new rating x 5; active skill = new rating x 2; knowledge or language skill = new rating x 1; skill group = new rating x 5; a new active skill 2, a new knowledge or language skill 1, a specialisation 7, a spell 5, a complex form 4, a positive quality at twice its cost. Training takes time and has caps per downtime: `characters.md`, "Advancement with Karma". A run pays a handful of Karma per runner (Core p. 372: survival 2, all objectives 2 or some 1, plus the challenge): `adventures.md`.
- **Nuyen** (¥) is what the job pays: haggled at the meet (an opposed Negotiation + Charisma [Social] test), from a 3,000¥ base per runner upward for danger and dirty work (Core p. 371). Lifestyle costs every month (`adventures.md`).
- Write both on the sheet without thousands separators: `Nuyen: 3200`, `Karma: 5`.

## Calling for a roll at the Table

1. The player says what the runner does. You name the test: `Agility + Pistols [Accuracy 5]`, the threshold or who opposes it, and any modifiers in dice ("-2 for the smoke, -3 because he is in melee").
2. The player rolls in the tray: picks attribute and skill, sets the modifier you named, picks the limit (a sheet limit button, or the stepper for Accuracy, Force or a rating, or None).
3. You roll the opposition with your dice tool, then say where that leaves things ("two net hits, unless something changes").
4. If Edge could still turn it, or a glitch could be saved, ask first; then narrate.

Write a roll in the notes in this shape: `Juno – Agility + Pistols [7]: 10 dice, 4 hits vs Reaction + Intuition 2 hits → 2 net hits, 10P -1 AP.`

## Session zero for this game

1. Say what the game is: a crew of criminals for hire in a corporate megacity, with magic and hacking. Settle how dark it gets and what stays off the table.
2. **Choose the books.** The core is always in play. Offer the optional books one by one, and let the group take a whole book, some of its rules, or none:
   - *Run & Gun*: more combat options, martial arts, called shots and gear (`options-runandgun.md`).
   - *Street Grimoire*: more traditions, spells, metamagic and spirits (`options-grimoire.md`).
   - *Run Faster*: more metavariants, qualities, the point-buy and life-module ways of building runners (`options-runfaster.md`).
   Write the choice under "How we play" in the campaign's own `world.md`, as a line `- Books: Core; Run & Gun (martial arts only); …`, and open an options file only when its book is switched on. When the group changes its mind later, change that line and say from which evening it counts.
3. Settle the level of play (street-level, normal, prime: `creation.md`) and make the runners: from scratch (`creation.md`) or ready-made (`characters.md`). A mix of roles helps (a face for talking, muscle, a hacker or rigger, someone Awakened), but any crew can work.
4. Settle why the crew works together and who their fixer is; give each runner a contact or two.
5. Tell the players how rolls go here: they roll their own Tests in the tray, Edge is a button, you name the limit and the modifiers.
6. Start with a simple job close to home, so the rules come one at a time.

## Which file when

Start files are read every evening; the others when a scene needs them.

| Question | File |
|---|---|
| Tests, Edge, the wound modifier, session zero | `rules.md` (start) |
| Initiative, actions, movement, attacks, defences, damage, called shots, grenades in a fight, dying | `combat.md` (start) |
| The sheet, the ready-made runners, advancement with Karma, contacts | `characters.md` (start) |
| The job, Mr. Johnson, legwork, pay and Karma rewards, reputation, designing runs and campaigns | `adventures.md` (start) |
| Seattle 2075, corps, gangs, the law, slang | `world.md` (start) |
| Building a runner: priorities, metatypes, qualities, skills, resources, final numbers | `creation.md` |
| Skill list, defaulting, climbing, perception, stealth, social modifiers, knowledge, languages, building and repairing | `skills.md` |
| Healing, fatigue, falling, fire, electricity, toxins and drugs, environment, barriers | `hazards.md` |
| Grunts, Professional Rating, lieutenants, named NPCs, critters, security | `opposition.md` |
| Spells, drain, spirits, the astral, adepts, initiation | `magic.md` |
| Hacking, marks, the Overwatch Score, hosts and IC, technomancers | `matrix.md` |
| Riggers, drones, vehicles, chases | `rigging.md` |
| Weapons, armour, augmentations, gear, lifestyles and their costs | `gear.md` |
| Optional rules, only if the group chose the book | `options-runandgun.md`, `options-grimoire.md`, `options-runfaster.md` |
| How rolls and fights look on the Table | the Table's own notes |

## Rulings

Where the booklet (RotS) and the core differ, play the core:

- **Blitz** rolls 5 Initiative Dice (Core p. 56), not the booklet's 4 or +1D6.
- **Glitch** is ones > half the pool rounded down; the Gremlins examples (RotS p. 24, and the core's own on p. 81) count one short.
- **Wound modifier** is -1 per 3 boxes on each monitor and also lowers Initiative (Core pp. 169-170).
- **Advancement** follows Core pp. 103-107 (per-downtime caps), not the booklet's one step per trait.
- **Attribute-only tests** have no limit (Core p. 47).
- **Full-auto, called shots, recoil, grenades, damage turning to Stun, Dodge, surprise**: `combat.md`. **Drain, shamans' drain attribute**: `magic.md`. **Hot-sim bonuses**: `matrix.md`, `rigging.md`.
