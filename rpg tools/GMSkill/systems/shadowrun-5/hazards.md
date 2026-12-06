# Shadowrun – hazards and healing

Open this file when a scene brings wounds to treat, fire, acid, cold, electricity, a fall, exhaustion, a toxin or drug, or a wall in the way. The fight itself is in `combat.md`. Holding your breath and swimming: `skills.md` (Core p. 137). The core has no separate rules for drowning, radiation or disease: treat them as environment fatigue or as a toxin with a Power you set, and the Cure Disease spell is in `magic.md`.

## Healing (Core p. 205-209)

Three kinds of care work differently:
- **First Aid** and the **Heal spell** remove boxes. Each works once per set of wounds. First Aid cannot follow Heal; Heal can follow First Aid.
- **Medicine** removes nothing itself; it adds dice to natural recovery.
- New damage taken later is a new set of wounds.

### Healing modifiers (p. 208)

| Situation | Dice |
|---|---|
| Good conditions (sterile clinic) | 0 |
| Average (indoors) | -1 |
| Poor (street, wilderness) | -2 |
| Bad (combat, bad weather, swamp) | -3 |
| Terrible (fire, severe storm) | -4 |
| No medical supplies | -3 |
| Improvised supplies | -1 |
| Wireless medkit or autodoc | +rating |
| Care given remotely through a medkit or autodoc | -2 |
| Helpers | as a teamwork test (`rules.md`) |
| Uncooperative patient | -2 |
| Awakened or Emerged patient | -2 |
| Implants in the patient | -1 for every 2 whole points of Essence lost |

A healer working on their own wounds also takes their wound modifier.

### First Aid (p. 205-206)

- Only with a **medkit**, even one whose supplies have run out (then -3 for no supplies), and only **within 1 hour** of the damage.
- **First Aid + Logic [Mental] (2)**, with the healing modifiers. Each **net hit** removes 1 box of Stun or Physical (ruling: the healer chooses which).
- Patient in any full-body armour: halve the boxes healed (round up).
- At most the First Aid rating in boxes. Once per set of wounds, never after magical healing.
- **Critical glitch**: the patient takes 1D3 more boxes (1D6 halved, round up).
- **In combat**: one Complex Action per Combat Turn, for as many turns as boxes healed; the rest of the healer's phases are free.
- **Diagnosis**: a First Aid (or Medicine) test against a threshold you set; net hits buy information.

### Medkits and autodocs (p. 208, p. 450)

- The medkit's rating **always adds to the Mental limit** of First Aid. Its rating adds to the **dice** only when it runs wirelessly (or an autodoc's First Aid or Medicine autosoft).
- In combat it must first be hooked up: a Complex Action.
- **Untrained**: Logic - 1 plus the device's rating in place of the First Aid skill.
- **Left to work alone** (wireless only): it rolls rating x 2, limit its rating.
- Rating 1-3 fits a pocket; 4-6 is a case. Restock its supplies after (rating) uses.
- **Slap patches** (p. 451):
  - **Stim**: removes (rating) Stun boxes for (rating x 10) minutes; then (rating + 1) boxes of Stun, unresisted, and no rest while it works. Frequent use: Addiction 2, threshold 1.
  - **Trauma**: a dying patient makes an immediate Stabilize test with Body instead of the skill; wireless, they are stabilised at once.
  - **Antidote**: +rating dice on toxin resistance for 20 minutes.
  - **Tranq**: Stun equal to its rating, resisted with Body alone.

### Medicine (p. 207-208)

- **Medicine + Logic [Mental]** with the modifiers. Each hit is **+1 die on the patient's later recovery tests**.
- The bonus counts only for intervals in which the doctor tends the patient: 30 minutes per day for Physical, 10 minutes per hour for Stun.
- Once per set of wounds, also after First Aid or magic. **Not in combat.**

### Natural recovery (p. 206-207)

Extended tests: each roll after the first has one die fewer (`rules.md`). The patient must rest the whole interval; sleep and unconsciousness count.

| Damage | Test | Interval | Each hit |
|---|---|---|---|
| Stun | Body + Willpower | 1 hour | heals 1 Stun box |
| Physical | Body x 2 | 1 day | heals 1 Physical box |

- Physical heals only once **all Stun is gone**.
- **Glitch**: that interval takes twice as long (the boxes still heal).
- **Critical glitch**: twice as long, and 1D3 more boxes.
- **Fatigue** does not heal while its cause lasts. Drain damage heals only naturally: no magic, no medkit, no First Aid (Core p. 278).

### Dying and stabilising (p. 170, p. 209)

- Physical monitor full: the runner is dying, and further damage fills **Overflow**, up to Body boxes. More than that: dead.
- Unstabilised: 1 more box every (Body) minutes.
- **Stabilize**: **First Aid + Logic [Mental] (3)** or **Medicine + Logic [Mental] (3)**, situational and healing modifiers apply; medkits and autodocs help. Success stops the bleeding. Each further try is at a cumulative -2.
- The Stabilize spell works; Heal does not. A toxin's antidote stabilises overflow from that toxin.
- Once stable, First Aid, Medicine and magic work as normal.

### Magical healing (p. 208)

The Heal spell: each hit heals 1 Physical box, up to its Force; once per set of wounds; not on Drain. Spells and drain: `magic.md`.

## Special damage (Core p. 170-171)

**Acid** (Physical):
- An acid attack that hits also lowers the rating of the armour it strikes by 1.
- Until washed off, neutralised or out of strength, it burns again each Combat Turn with its base DV 1 lower, and takes another point of armour each time (worn armour first; "+" pieces if you like).
- It may raise Light Smoke around the target.

**Cold** (Physical): may make armour brittle. Roll the armour's rating as dice for anything hit directly.
- No hits: the armour breaks and stops protecting. It can be repaired (Building and Repairing, `skills.md`).
- Glitch: destroyed beyond repair. Critical glitch: it fails dangerously.

**Electricity** (stun baton, taser, shock glove, Lightning Bolt): Stun or Physical by the weapon. Non-conductivity adds its rating to armour. If it does at least 1 box:
- -1 die on all actions and Defense Tests (not resistance) for 1 Combat Turn, and **-5 Initiative** at once.
- Repeated hits do not stack, but each damaging hit while affected adds 1 turn to the penalty.
- A score pushed to 0 or below loses its last action. With no score left, the -5 comes off at the start of the next turn.
- Electronics and drones always take it as Physical. Any damage also does Matrix damage equal to half the Physical boxes (round down). Vehicles take damage but no extra effect.

**Fire** (Physical): may set things alight.
- **Catching fire**: roll armour + fire resistance + the fire's AP (negative), threshold = the attack's net hits. Success: not burning (yet). "+" pieces are left out (you may test them apart).
- **Fire AP**: open flame -2; flamethrower-type weapons -6; fire spells -Force.
- **Burning**: DV 3 at the end of each Combat Turn, resisted as usual with Body + Armor; the DV rises by 1 at the start of each later turn, until the fire is out or the thing is gone.
- **Putting it out** (water, smothering, rolling on the ground): **Agility + Intuition**, a Complex Action; each hit lowers the fire's DV by 1. A burning thing can set nearby flammables alight.

## Falling (Core p. 172)

- A fall of more than 3 m: **Physical DV = metres fallen, AP -4**, resisted with Body + Armor. Lower it for a soft landing (sand, branches).
- A falling body drops 50 m in the first Combat Turn, 150 m in the second, then 200 m a turn.

## Fatigue (Core p. 172)

Fatigue is **Stun** from strain or harsh surroundings, resisted with **Body + Willpower**, no armour. It does not heal while its cause lasts.

- **Sprinting**: each Sprint in consecutive Action Phases or Combat Turns does cumulative fatigue: 1S, then 2S, then 3S, until the runner eases off. **Running** without sprinting: the same, every 3 minutes.
- **Environment** (heat, cold, damp, dryness, pollution, radiation): starts at 1S and rises by 1 each interval. It keeps coming after the victim passes out.

| Severity | Interval |
|---|---|
| Mild | 6 hours |
| Moderate | 3 hours |
| Harsh | 1 hour |
| Extreme | 1 minute |
| Deadly | 6 seconds (2 Combat Turns) |

Ruling: the core gives Extreme as "1 minute (10 Combat Turns)", but a minute is 20 Combat Turns (p. 158); use 1 minute.

- **Hunger, thirst, sleep**: after 24 hours without food, water or sleep, fatigue starts at 1S and rises each interval: hunger 6 days, thirst 2 days, sleep 3 hours. It stops when the need is met.

## Toxins (Core p. 408-410)

### What a toxin has

- **Vector**:
  - **Contact**: through the skin. A liquid may coat a weapon and gets in with any melee hit, damage or not.
  - **Ingestion**: eaten or drunk; usually slow.
  - **Inhalation**: gas or spray.
  - **Injection**: dart, needle, or an edged weapon whose melee hit does damage.
- **Speed**: when the effect lands, always as a Combat Turn ends. Immediate = the end of this turn; "1 Combat Turn" = the end of the next turn.
- **Power**: the DV for damaging toxins; for the others, whether the effects happen at all.
- **Penetration**: like AP, against protective gear.
- **Effect**: damage and/or the conditions below.

### Using a toxin (p. 409)

1. At the Speed's end, the victim rolls **Body + Willpower + protection rating**. Each hit takes 1 off the Power.
2. Power 0: nothing happens at all.
3. Otherwise the effects come with the Power left: damage of that many boxes, and any listed conditions.
- **Several doses at once**: +1 Power per extra dose; you may lengthen the duration.
- **Still exposed** when the Speed interval passes again: another resistance test, Power +1 more each time, cumulative.
- **Antidotes** work only if taken before the effect lands. Afterwards they do not undo damage but may ease the other effects. Many neurotoxins have none.

**Conditions**:
- **Disorientation**: -2 dice on all actions for 10 minutes.
- **Nausea**: if the Power left exceeds Willpower, the victim can do nothing for 3 Combat Turns. Either way, wound modifiers are doubled for 10 minutes.
- **Paralysis**: if the Power left exceeds Reaction, no physical actions for 1 hour. If not, -2 dice for that hour.

### Protection (p. 408)

| Gear | Against | Gives |
|---|---|---|
| Chemical seal | contact, inhalation | immunity (unless breached) |
| Gas mask, internal air tank | inhalation | immunity |
| Chemical protection (armour upgrade) | contact | +rating |
| Respirator, tracheal filter | inhalation | +rating |
| Toxin extractor | all toxins | +rating |
| Digestive expansion | ingestion | +2 |
| Dwarf natural resistance | toxins and diseases | +2 |
| Pathogenic defense | diseases | +rating |

### Sample toxins (p. 409-410)

| Toxin | Vector | Speed | Pen | Power | Effect |
|---|---|---|---|---|---|
| CS / tear gas | contact, inhalation | 1 turn | 0 | 8 | Stun, disorientation, nausea |
| Gamma-scopolamine | injection | immediate | 0 | 12 | paralysis, then truth serum |
| Narcoject | injection | immediate | 0 | 15 | Stun only |
| Nausea gas | inhalation | 3 turns | 0 | 9 | disorientation, nausea |
| Neuro-Stun VIII / IX / X | contact, inhalation | 1 turn | 0 / 0 / -2 | 15 | Stun, disorientation |
| Pepper punch | contact, inhalation | 1 turn | 0 | 11 | Stun, nausea |
| Seven-7 | contact, inhalation | 1 turn | -2 | 12 | Physical, disorientation, nausea |

- **Gamma-scopolamine**: about an hour of paralysis. Then for another hour the victim's Willpower is 3 lower (minimum 1), which helps any questioning.
- **Going inert in air**: CS and nausea gas after 2 minutes; Neuro-Stun VIII and Seven-7 after 10 minutes; Neuro-Stun IX and X after 1 minute.
- Washing with soap and water ends CS nausea early. Wind disperses gas outdoors.
- Costs: `gear.md` (Core p. 409).

## Drugs (Core p. 410-412)

Drugs are toxins taken on purpose. Besides Vector and Speed they have a **Duration** and an **Addiction Type** (psychological, physiological or both). Play the high; do not gloss over it.

| Drug | Taken | Speed | Lasts | Effect | Afterwards |
|---|---|---|---|---|---|
| Bliss | inhaled, injected | 1 turn | 6 - Body hours (min 1) | Reaction -1, thresholds +1, limits -1, High Pain Tolerance 3 | – |
| Cram | eaten, inhaled | 10 min | 12 - Body hours (min 1) | Reaction +1, +1D6 Initiative Dice | 6 Stun, no resistance |
| Deepweed | eaten, inhaled | immediate | 6 - Body hours (min 1) | forces the Awakened into astral perception; Physical limit -1, Mental limit +1, Willpower +1 | -1 to all dice pools and limits, as long again |
| Jazz | inhaled | immediate | 10 x 1D6 min | Reaction +1, Physical limit +1, +2D6 Initiative Dice | disorientation, as long again |
| Kamikaze | inhaled | immediate | 10 x 1D6 min | Body +1, Agility +1, Strength +2, Willpower +1, Physical limit +2, +2D6 Initiative Dice, High Pain Tolerance 3 | Reaction -1, Willpower -1, limits -2 as long again; 6 Stun, no resistance |
| Long haul | injected | 10 min | 4 days | no need for sleep, no fatigue | sleeps 8D6 hours; kept awake: disorientation |
| Nitro | inhaled | 1 turn | 10 x 1D6 min | Strength +2, Willpower +2, Perception +2, Physical limit +2, High Pain Tolerance 6 | limits -2 and 9 Stun, no resistance |
| Novacoke | inhaled, injected | 1 turn | 10 - Body hours (min 1) | Reaction +1, Charisma +1, Perception +1, Social limit +1, High Pain Tolerance 1 | Charisma and Willpower drop to 1, limits -1, as long again |
| Psyche | eaten | 10 min | 12 - Body hours (min 1) | Intuition +1, Logic +1, Mental limit +1; sustaining spells costs only -1 die each | – |
| Zen | inhaled | 5 min | 10 x 1D6 min | Reaction -2, Willpower +1, -1 die on physical actions | – |

- A second dose of long haul gives another 1D6 / 2 days awake, then 10 unresisted Stun and the crash. No further dose works.
- High Pain Tolerance is a quality (`creation.md`): it lets the user ignore some boxes for wound modifiers.
- **BTLs** (p. 412-413): better-than-life simsense with the safeties removed: dreamchips, moodchips (afterwards the opposite mood for an hour or two), personafix (the user becomes someone else), tripchips. Speed immediate, usually 10 x 1D6 minutes, psychological addiction. Chips erase themselves after one use; defeating that takes Hardware + Logic (10, 1 hour). Downloads need a hot-sim module.
- Costs: `gear.md` (Core p. 411, 413).

### Addiction (Core p. 413-415)

**Addiction Test**:
- Due on each use within a run of (11 - Addiction Rating) consecutive weeks of use.
- Each week without it lowers the threshold by 1, back to normal on the next use. At threshold 0 the clock stops until the next use.
- Psychological: **Logic + Willpower**; physiological: **Body + Willpower**; both: two tests. Threshold from the table.
- Several substances: a test for each.

**Failing** gives the Addiction quality for that substance, with no Karma for it (`creation.md`, Core p. 77). If the runner already has it, it worsens a step: Mild, Moderate, Severe, Burnout.

**Failing at Burnout** permanently lowers the higher of Body and Willpower by 1, and its maximum. On a tie: Body for physiological, Willpower for psychological, a coin for both. At 0, the runner falls into a coma: both monitors full, then overflow begins.

| Substance | Rating | Threshold |
|---|---|---|
| Alcohol | 3 | 2 |
| Bliss | 5 | 3 |
| Cram | 4 | 3 |
| Jazz | 8 | 3 |
| Kamikaze | 9 | 3 |
| Long haul | 2 | 1 |
| Nitro | 9 | 3 |
| Novacoke | 7 | 2 |
| Psyche | 6 | 2 |
| Soykaf | 1 | 2 |
| Zen | 3 | 1 |
| BTL dreamchip / moodchip / personafix / tripchip | 6 / 6 / 7 / 8 | 1 / 2 / 2 / 3 |
| Hot-sim / legal simsense | 3 / 2 | 1 / 1 |
| Skillwires | 5 | 2 |
| Foci | total Force of active foci | 2 |
| Essence drain (critter) | the critter's Magic | 2 |

The core gives deepweed no row: set one yourself if it comes up (it is a strong physiological narcotic).

- **Craving**: an addict resists it with a Withdrawal Test (made like the Addiction Test, with the addiction level's modifiers). Losing means fix or withdrawal (effects under the quality, p. 77).
- **Getting clean**: clean for (Addiction Rating) weeks, then pass an Addiction Test, then pay Karma to buy off the quality. Failing either way: still in withdrawal, start again.
- **Overdose** (p. 415): taking a drug while on it, or on one with a shared effect (cram and novacoke both raise Reaction), does Stun equal to the summed Addiction Ratings, resisted with Body + Willpower.

## Barriers (Core p. 197-198, p. 436)

Barriers have **Structure** and **Armor**. Each square metre (about 10 cm thick) has Structure boxes.

| Barrier | Structure | Armor | For example |
|---|---|---|---|
| Fragile | 1 | 2 | ordinary glass |
| Cheap | 2 | 4 | drywall, plaster, a door, a tyre |
| Average | 4 | 6 | furniture, plastiboard, ballistic glass |
| Heavy | 6 | 8 | tree, hardwood, dataterm, lamp post, chain link |
| Reinforced | 8 | 12 | densiplast, security door, armoured glass, Kevlar wallboard |
| Structural | 10 | 16 | brick, plascrete |
| Heavy structural | 12 | 20 | concrete, metal beam |
| Armoured or reinforced | 14 | 24 | reinforced concrete |
| Hardened | 16+ | 32+ | blast bunker |

### Shooting through (p. 197-198)

- The target behind it gets cover. If they are completely hidden: blind fire for the shooter, and the target is unaware (no defence). A transparent barrier hides nothing but must still be pierced.
- **Modified DV not more than the barrier's AP-modified Armor**: it does not get through.
- Ruling: the core's own example lets a DV equal to the Armor through; play equal as getting through.
- **Penetrating weapons** (bullets, thrusting blades) that get through: the barrier takes 1 box unresisted (or none, your call). Bursts: 2 boxes for 3 bullets, 3 for 6, 4 for 10. The rest goes on to the target, less those boxes.
- **Other attacks**: the barrier resists with Structure + Armor. Damage past its Structure carries through to the target behind.
- **A body as a shield**: use its Body as Structure, its armour as usual; it takes the damage first. The holder takes -1 Agility and Reaction per point that the shield's Body exceeds the holder's Strength.

### Breaking through (p. 197-198)

1. Attack as normal. There is no defence, so the hits only add to the DV. No hits: base DV. Only a critical glitch misses. Demolitions may replace the attack skill with charges set in time.
2. Adjust the DV:

| Attack | DV |
|---|---|
| Melee, unarmed, combat spell | unchanged |
| Bullets, projectiles | the penetration rule above |
| Explosive in contact with the barrier | base DV x 2 |
| Anti-vehicle rocket or missile | base DV x 2 |

3. The barrier rolls **Structure + Armor**; Stun is ignored.
4. Damage at or above the Structure rating makes a hole: 1 square metre per full Structure rating of damage.
- An explosion that destroys a barrier throws shrapnel: DV = the explosive's DV - Structure, Blast -1/m (p. 436).

## At the Table

- **Toxin, fatigue, overdose and addiction tests** are two-attribute tests on the player's "Two attributes" row (Body + Willpower, or Logic + Willpower), protection gear stepped onto the dice, no limit. Toxin, fatigue and overdose resistance reduce boxes, so the player **waives the wound modifier** there (Core p. 170), even though the Table's own notes name only damage resistance and drain. Addiction tests keep it.
- **Natural recovery** is rolled in the tray each interval, with one die fewer each time (dice modifier); Body x 2 is the Body row with the Body again stepped onto the dice. Track the hits in your notes.
- **First Aid, Medicine, Stabilize**: the healer's skill row with Logic, limit Mental stepped up by the medkit's rating; the healing modifiers on the dice.
- **Burning, acid, electricity penalties, toxin timers**: the Table has no tracker for them. Declared: the GM handles it, in your notes, and say each turn what still burns or bites.
- Healed boxes come off the `Physical:` and `Stun:` lines in `party.md`; take `Overflow:` off once the runner is stable and back within the monitor.
