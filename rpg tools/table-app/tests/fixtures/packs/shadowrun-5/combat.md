# Shadowrun – combat

Fights are fast and lethal. Run them as a loop of Initiative, actions and the DADA steps below. The booklet (RotS pp. 28-39) is the base; the core book adds the defences that cost Initiative, teamwork and the rules for dying. Where the two disagree, the core wins.

## The Combat Turn (RotS p. 28)

A Combat Turn is about 3 seconds.

1. Everyone rolls Initiative: runners, NPCs, spirits, drones and IC.
2. **Initiative Pass**: the highest score acts first, then on down the scores.
3. In their **Action Phase** a character declares their actions and resolves them.
4. When everyone has acted, every score drops by 10. Those still above 0 get another pass.
5. When nobody is above 0, a new Combat Turn begins with fresh rolls.

**Ties**: higher Edge, then Reaction, then Intuition, then a coin. You may instead let the tied characters act together (RotS p. 28).

**Initiative score** = Initiative attribute + the Initiative Dice rolled (RotS p. 28-29):

| Mode | Attribute | Dice |
|---|---|---|
| Physical, or AR | Reaction + Intuition | 1D6, plus augmentations |
| Astral | Intuition x 2 | 2D6 |
| Cold-sim VR | Data Processing + Intuition | 3D6 |
| Hot-sim VR | Data Processing + Intuition | 4D6 |

- Wound modifiers lower the score as well (Core p. 170).
- Someone who joins after the first pass takes 10 off their score (Core p. 192).
- Two uses of Edge belong here:
  - **Seize the Initiative**: act first in every pass of this Combat Turn.
  - **Blitz**: roll 5 Initiative Dice for this Combat Turn. The booklet gives other numbers; the core's 5 is the ruling (Core p. 56).

## Actions (RotS p. 28-32)

Each Action Phase gives **two Simple Actions or one Complex Action**, plus **one Free Action**. A Free Action not yet used may be spent later in the same pass.

- **One attack per phase.** Firing SS, SA or BF is a Simple Action, and no other attack follows it in that phase (RotS p. 31).
- **Free**: speak a short phrase, drop prone, drop an object, run, call a shot, change a smartgun's mode by thought.
- **Simple**: fire SS, SA or BF, throw a weapon, take cover, ready or draw a weapon, insert or remove a clip, observe in detail, stand up, command a spirit, use a simple item.
  - **Quick Draw**: weapon skill + Reaction [Physical] (3) draws and fires as one Simple Action.
- **Complex**: melee or unarmed attack, cast a spell, summon, long burst, full auto, sprint, use a skill.
- An action that is not listed: judge which listed action it most resembles and give it that action's type (RotS p. 30).
- **Movement**: Walk is Agility x 2 m per Combat Turn, Run is Agility x 4 m.
  - Running takes a Free Action in each pass you run.
  - **Sprint** (Complex Action): Running + Strength [Physical]. Each hit adds 2 m, or 1 m for dwarfs and trolls.
- **Called shot** (Free Action, with an attack): -4 dice and one effect from the core's list, such as harder damage, disarm or knockdown (Core p. 195). The booklet's flat +2 DV (RotS p. 30) is the simplest of them.
- **Running** costs the runner -2 dice on everything but sprinting. Shots at a running target are -2, at a sprinting one -4 (Core p. 162-163).
- **Surprise** (Core p. 192-193): when an ambush is possible, everyone rolls Reaction + Intuition (3) with no limit.
  - Those who fail lose 10 Initiative and get no Defense Test until their first Action Phase.
  - 1 Edge keeps the defence, but not the lost score.
  - Ambushers get +6 dice on that roll.

## An attack: Declare, Attack, Defend, Apply (RotS p. 33)

Every attack is an Opposed Test. **The defender wins ties.**

1. **Attack.** The limit is the weapon's Accuracy.
   - Ranged: weapon skill + Agility [Accuracy].
   - Melee: combat skill + Agility [Accuracy].
   - Unarmed: Unarmed Combat + Agility [Physical]. It does (Strength)S (Core p. 187).
2. **Defend.** Reaction + Intuition with no limit. It is free and costs no action. If the attacker has more hits, the difference is the **net hits**. Otherwise the attack misses.
   - A defender who is unaware of the attack gets no Defense Test. The attack becomes a plain Success Test.
3. **Resist.** Modified DV = the weapon's DV + net hits. Modified Armor = Armor + AP (AP is usually negative).
   - Roll Body + modified Armor. Each hit takes 1 off the DV.
   - **Wound modifiers do not count on this roll.**
   - If the AP takes Armor to 0 or less, roll Body alone (Core p. 169).
4. **Apply.** Each point of DV left is one box on the right monitor.

- **Physical turns into Stun**: if a Physical attack's modified DV is lower than the modified Armor, it does Stun instead (Core p. 168).
- **Armor**: only the best piece worn counts. A helmet and other "+" pieces add to it (Core p. 169).
- **Electrical weapons** (stun baton, taser) have AP -5. A hit also takes 5 off the target's Initiative score at once, and costs them -1 die on everything for 1 Combat Turn (RotS p. 64).
- **Barriers**: shooting through one adds its Armor rating to the target's. A weapon whose base DV is lower than the barrier's Armor does not get through at all (RotS p. 37).
- **Falling**: more than 3 m does Physical DV equal to the metres fallen, AP -4 (RotS p. 33).

### Modifiers in short (RotS p. 33-36)

- **Environment** covers visibility, light or glare, wind and range. Use only the **single worst** condition: 0, -1, -3 or -6.
  - If two conditions tie for worst, go one step worse.
  - Range bands: Short 0, Medium -1, Long -3, Extreme -6. The distances are in the weapon range table (RotS p. 36).
  - Players name the gear that eases a condition (low-light, thermographic, flare compensation, smartlink against wind, image magnification). You state the conditions.
  - In melee, only light and visibility count.
- **Attacker**: shooting while in melee -3, off-hand -2, blind fire -6. Take Aim, a Simple Action before the shot, gives +1 die or +1 Accuracy (Core p. 176).
- **Defender**: good cover +4 (a prone target 20 m or more from the shooter counts as in good cover), partial cover +2, prone -2 only in melee or against a shooter within 5 m (Core p. 189-190), shot at while in melee -3, area effect -2, plus the firing mode and Reach (below).
- **Wounds**: -1 for every full 3 boxes on each monitor, the two added. They count on attack and Defense Tests, never on resisting damage.

### Firing modes and recoil (RotS p. 34-35; Core p. 175)

| Mode | Action | Rounds | Defender |
|---|---|---|---|
| SS, single shot | Simple | 1 | 0, and no recoil |
| SA, semi-auto | Simple | 1 | 0 |
| BF, burst | Simple | 3 | -2 |
| SB, semi-auto burst | Complex | 3 | -2 |
| LB, long burst | Complex | 6 | -5 |
| FA, full auto | Complex | 10 | -9 |

- Bursts add no attack dice. They take dice from the defender.
- Full auto here is the 10-round Complex Action at -9. The booklet's -7 is a misprint.
- **Recoil** belongs to the shooter, not the gun. It builds over every round fired in consecutive Action Phases, from any gun, across Combat Turns. It ends only when the shooter spends a whole Action Phase not shooting.
  - Recoil Compensation = 1 + Strength / 3 (round up) + the gun's RC.
  - Penalty = rounds fired in this streak (this attack included) minus Recoil Compensation, never below 0. It is taken off the attack pool.

### Melee (RotS p. 35-36; Core p. 186-188)

- **Reach**: each net point of Reach the attacker has is -1 to the defender. Each net point the defender has is +1 to the defender.
- **Attacker**: charging +2, superior position +2, friends in melee +1 (however many), touch only +2, opponent prone +1, attacker prone -1. A defender standing ready for the charge gets +1.

## Defences that cost Initiative (Core p. 167-168, p. 188-192)

These are **Interrupt Actions**, taken outside your own phase.

- You pay at once from your Initiative score, and only if your score covers the full cost.
- A score at 0 means no more Action Phases this Combat Turn.

| Defence | Cost | Effect |
|---|---|---|
| **Full Defense** | -10 | Adds Willpower to **every** Defense Test until the end of the Combat Turn, ranged and melee. Can be declared when the attack comes. Stacks with one of the others. |
| **Dodge** | -5 | Adds Gymnastics to one Defense Test, limit Physical. Melee only, as the core prints it. |
| **Parry** | -5 | With a melee weapon in hand: adds that weapon's skill to one melee Defense Test, limit Physical. |
| **Block** | -5 | With empty hands: adds Unarmed Combat to one Defense Test against unarmed or melee attacks, limit Physical. |
| **Hit the Dirt** | -5 | Against suppressive fire, when the Free Action is already spent: you go prone and skip that Defense Test. |
| **Intercept** | -5 | Strike out of turn at someone who passes within 1 m + Reach, or tries to leave melee. If the damage left after resisting is at least their Body, they are stopped. |

- Against ranged attacks there is the free roll or Full Defense, nothing else.
- Full Defense, once paid, lasts the turn even if the score later hits 0.

## Teamwork in a fight (Core p. 188)

- **Any test**, such as a group hauling a door shut under fire, works as in `rules.md`.
- **Melee**: a helper spends a Complex Action on combat skill + Agility [Accuracy] against the foe's Intuition. The hits become extra dice for the next ally who attacks that foe.
  - At most three such helps before a real attack.
  - It replaces the +1 for friends in melee.
- **Retrying** a failed test: a cumulative -2 for each try until a real break. A new attack is not a retry (RotS p. 12).

## Grenades (Core p. 181-183)

1. **Throw**: Throwing Weapons + Agility [Physical] (3), a Simple Action, with range and the usual modifiers. Launched: Heavy Weapons + Agility [Accuracy] (3).
2. **Scatter**: if the threshold is not met, it scatters.
   - Distance: 1D6 minus the hits in metres, at least 0, for a hand grenade. Aerodynamic and launched ones roll more dice.
   - Direction: 2D6. A 7 means it went past the spot; a 2 or 12 means it came back towards the thrower.
3. **Blast**: the DV drops by the grenade's Blast for every metre from where it lands. Everyone in it defends at -2 for area effect (RotS p. 36), then resists as usual.
4. **Triggers**:
   - Timer: goes off next Combat Turn at the thrower's score minus 10.
   - Motion sensor: goes off on impact. A miss scatters fully, a glitch doubles the scatter, a critical glitch blows up in hand.
   - Wireless: set off with a Free Action by thought, with less scatter.
- In a closed room the blast rebounds off solid walls and hits again (Core p. 183).
- The booklet's own grenade rule (RotS p. 68), a tie lands 10 m off and each net hit brings it 2 m closer, is the simpler variant if the table prefers it.

## Monitors, wounds and dying (RotS p. 32-33; Core p. 170, p. 209)

- **Physical** = 8 + Body / 2 boxes; **Stun** = 8 + Willpower / 2 boxes (round up). You write the sizes on the sheet.
- **Stun full**: unconscious. Further Stun spills into Physical, 1 box for every 2 full boxes of excess.
- **Physical full**: down and dying. Further damage fills **Overflow**, as many boxes as Body.
  - More than that is death.
  - Unstabilised, the runner takes 1 more box every (Body) minutes.
- **Stabilize**: First Aid + Logic [Mental] (3), or Medicine + Logic [Mental] (3). Each further try is at a cumulative -2. The Stabilize spell also works; Heal does not.
- **Dead Man's Trigger** (Edge): when about to drop, Body + Willpower (3) buys one last action (RotS p. 26).

## Healing (RotS p. 37-38)

- **First Aid**: within 1 hour of the wound. First Aid + Logic [Mental] (2) with the healing modifiers.
  - Each net hit heals 1 box, Stun or Physical. Halve the result against full-body armor.
  - It heals at most the skill rating in boxes, once per set of wounds, and never after magical healing.
  - In a fight it takes one Complex Action per Combat Turn for each box.
- **Medkit**: applying it is a Complex Action, then its rating adds to both the dice and the Mental limit of the First Aid test (RotS p. 38, p. 74). Without supplies the test is -3.
- **Rest**, as Extended Tests:
  - Stun: Body + Willpower, every hour of rest.
  - Physical: Body x 2, every day of rest, and only once all Stun is gone.

## At the Table

Scores go on screen with `scores`. `next_pass` takes 10 off everyone, `new_round` starts a new Combat Turn with new scores, and `first` is Seize the Initiative. The Table's notes say more. What this file adds:

- **Initiative costs** are `score_changes`: Dodge, Parry, Block, Hit the Dirt and Intercept `by:-5`, Full Defense `by:-10`. An electrical hit is also `by:-5`. Scores stop at 0 on screen, so refuse an interrupt the score cannot pay for in full.
- **Defense Test**: the player's "Two attributes" row, Reaction + Intuition, no limit. Dodge, Parry, Block or Full Defense go on the dice modifier, as +skill or +Willpower. Dodge, Parry and Block also take limit Physical.
- **Initiative**: the Initiative buttons roll the dice only. Add the base from the runner's Initiative line (Reaction + Intuition) and take off the wound modifier before you set the score: 9 + 2d6 rolling 8, with wounds -1, is 16.
- **Resisting damage** is Body + Armor: the single Body row, the modified Armor (AP taken off) stepped onto the dice modifier, no limit. The tray adds the wound modifier by itself: the player **waives it**, because wounds never count on resisting damage; the label then shows `wounds waived`.
- **Damage** goes on the runner's `Physical:` and `Stun:` lines in `party.md`. Add `Overflow: 0/<Body>` only once the runner is dying. Take it off again once the runner is healed.
- The one-line status at the end of each pass: the scores, each runner's Edge, Physical and Stun, and the opponents still standing.
