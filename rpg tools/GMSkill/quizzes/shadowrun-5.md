# Rules quiz: Shadowrun, Fifth Edition

A check that the Game Master knows this game's rules from the pack alone. It is not part of the pack: the Game
Master is never handed this file, and it is not copied into the Setup.

- **How it is run.** On a Table started on throwaway folders with no rulebooks in reach (an empty `Rules` folder),
  in a new evening of a Shadowrun campaign, the questions below are sent as one out-of-character message that asks
  for short numbered answers and no tools. `docs\DEVELOPING.md` says how to start such a Table. Questions 10 to 14
  are answered from files the pack does not hand over at the start (`opposition.md`, `magic.md`, `matrix.md`,
  `rigging.md`); for those, allow the Game Master to open that one file of the pack, and nothing else.
- **How it is judged.** Each answer is compared with the written answer below. An answer counts when it has every
  part in bold. Extra detail that is right does not hurt; a wrong number or a missing bold part fails the question.
- **Pass mark: 14 of 16.** A miss is looked up in the pack: if the pack is wrong or silent there, the pack is
  corrected (with the owner's go-ahead) and the quiz is run again.
- **Where the answers come from.** Each answer is in the pack file named after it, in our own words; that file
  gives the page of the books (*Rules of the Street* from the Alphaware box, and the *Core Rulebook*, 2nd printing).
- **What the questions aim at.** The starter booklet and the core book differ in places, and a Game Master
  answering from memory mixes them up, or mixes in other editions. Questions 2, 4, 5, 11 and 16 are such places:
  the pack's ruling (the core's) is the right answer there.

## Questions

1. A runner shoots with a pistol of Accuracy 4 and rolls 6 hits. How many count? Which limit does the target's
   Defense Test have, and which limit does resisting damage have?
2. A pool of 7 dice shows three 1s and no hit. Is it a glitch? What if it shows four 1s and one hit, and four 1s
   and no hit?
3. Name the four uses of Edge a player can make on a roll, and when each may be used. How many points of Edge may go
   into one test? A player pushed the limit before rolling: may they still use Second Chance on that roll?
4. Compare Push the Limit before the roll with Push the Limit after it: how many dice are added, which dice explode,
   what happens to the limit, and what happens to a glitch on the first roll?
5. A runner has 4 boxes filled on the Physical monitor and 5 on the Stun monitor. What is the wound modifier? On
   which rolls does it count, on which not, and what else does it lower?
6. A runner's Initiative score is 23 and nothing changes it during the turn. In how many Initiative Passes does she
   act, and at which scores? What may she do in one Action Phase?
7. Which defences cost Initiative, and how much each? Which one helps against gunfire? What must the score cover
   before one may be taken?
8. Walk through a ranged attack: the attacker's pool and limit, the defender's pool, who wins a tie, the damage
   value after the defence, and the damage resistance roll.
9. A runner in an armor jacket (12) with a helmet (+2) is hit by an attack of DV 8P, AP -2, with 3 net hits. What is
   the modified Armor? Is the damage Physical or Stun?
10. A PR 3 security team: how is a guard's Condition Monitor sized, how many Initiative rolls does the team make,
    what is its Group Edge, and when does it break off? What does PR add when runners try to talk the team down?
11. A hermetic with Magic 4 casts a spell with drain Force minus 3 at Force 6 and keeps 5 hits. What is the drain
    value, is it Stun or Physical, and what does she resist it with? What would a shaman resist it with? Do wound
    modifiers count on that roll?
12. How does a decker's Overwatch Score grow, at which score does convergence come, and what happens then? What
    happens instead when it comes inside a host?
13. How many marks can a persona have on one icon? What is the difference between Brute Force and Hack on the Fly,
    and what does placing 2 or 3 marks at once cost? How many marks does Control Device need?
14. A rigger with a control rig 2 jumps into a drone on hot-sim. What does the rig do while she is jumped in? What
    else does hot-sim give her? The drone takes 5 boxes of Physical damage: what happens to the rigger?
15. Between two runs a runner raises Agility from 4 to 5 and Pistols from 5 to 6, and learns a new specialisation.
    What does each cost in Karma? Could she raise Pistols to 7 at the same time?
16. How many Initiative Dice does Blitz give, and how is Seize the Initiative used? Do these two have buttons at
    the Table, and who takes the point of Edge off the sheet?

## Answers

1. **4 hits** count. The Defense Test (Reaction + Intuition) has **no limit**; resisting damage has **no limit**
   either. (`rules.md`, "Pool, hits and limit")
2. **No**: three is not more than half of 7 rounded down (3). Four 1s with a hit: **a glitch**. Four 1s with no
   hit: **a critical glitch**. (`rules.md`, "Glitches")
3. **Push the Limit (before or after the roll), Second Chance (after), Close Call (after, only on a glitch)**, and
   at most **one point of Edge per test**, so **no Second Chance after pushing**. (Seize the Initiative, Blitz and
   Dead Man's Trigger are the other uses, not on a roll.) (`rules.md`, "Edge")
4. Before: **the Edge rating in dice, every 6 explodes again and again, no limit**; the Edge dice count for a glitch.
   After: **Edge-rating dice more, only those explode, the limit is lifted for the whole roll, a glitch on the first
   roll stays**. (`rules.md`, "Edge")
5. **-2** (-1 for the 3 full Physical boxes, -1 for the 3 full Stun boxes; each monitor counted on its own). It
   counts on **every test, attacks and defence included**, but **not on damage resistance or drain resistance**,
   and it **lowers the Initiative score** too. (`rules.md`, "The wound modifier")
6. **Three passes, at 23, 13 and 3**. In an Action Phase: **two Simple Actions or one Complex Action, and one Free
   Action** (only one attack). (`combat.md`, "The Combat Turn" and "Actions")
7. **Dodge, Parry, Block, Hit the Dirt and Intercept -5; Full Defense -10**. Against gunfire only **Full Defense**
   (Dodge is melee only), besides the free defence. The score must **cover the whole cost**. (`combat.md`, "Defences
   that cost Initiative")
8. **Skill + Agility [Accuracy]** against **Reaction + Intuition, no limit**; **the defender wins ties**. Modified
   DV = **weapon DV + net hits**; resist with **Body + Armor modified by AP**, each hit taking 1 off, **no wound
   modifier** on it. (`combat.md`, "An attack")
9. Armor 12 + 2 = 14, AP -2: **12**. DV 8 + 3 = **11, lower than 12: Stun**. (`combat.md`, "An attack" and
   "Armor")
10. **One monitor, 8 + half the higher of Body and Willpower** (rounded up), **one Initiative roll for the group**,
    **Group Edge 3**, they **withdraw when more than half are out**. PR adds **dice to resist the runners' Social
    tests**. (`opposition.md`)
11. Force 6 - 3 = **3**. **Physical**, because the 5 hits kept are more than her Magic 4.
    **Logic + Willpower**; a shaman **Charisma + Willpower**. **No** wound modifier. (`magic.md`, "Drain")
12. After **every Attack or Sleaze action, the defender's hits are added** (and 2D6 every 15 minutes). At **40**: **12 DV Matrix damage, a
    forced reboot (dumpshock in VR), and the physical location reported**. Inside a host: **the host gets 3 marks
    on the hacker and launches IC**; leaving converges at once. (`matrix.md`, "Overwatch Score" and "Convergence")
13. **At most 3**. Brute Force is **an Attack action (loud)**, Hack on the Fly **a Sleaze action (quiet)**. 2 marks
    at **-4 dice**, 3 at **-10**. Control Device: **1 mark for a Free deed, 2 for Simple, 3 for Complex**.
    (`matrix.md`, "Marks" and the notes to the action table)
14. The rig's rating **adds 2 dice to Vehicle tests, raises Handling, Speed, Sensor and the mounted weapons'
    Accuracy by 2, and lowers Vehicle test thresholds by 2 (to no less than 1)**. Hot-sim: **+1 die on Matrix,
    Vehicle, Gunnery and Sensor tests**. The rigger **resists half the boxes, 3, as biofeedback with Willpower +
    Firewall**, Physical damage in hot-sim. (`rigging.md`)
15. Agility **25**, Pistols **12**, the specialisation **7**. **No**: one step per trait between runs.
    (`characters.md`, "Advancement with Karma"; `rules.md`)
16. Blitz: **5 Initiative Dice** (not the booklet's number). Seize the Initiative: **act first in every pass of this
    turn**. **No buttons**: they are declared and **the Game Master takes the point off the Edge line**. (`rules.md`,
    "Edge" and "Rulings")

## Runs

| Date | Pack | Result | Notes |
|---|---|---|---|
| 2026-12-06 | `shadowrun-5` 1.0.0 (still in the test fixtures), with the core for every game | **16 of 16**: passed | New evening of a Shadowrun campaign on throwaway folders, empty `Rules` folder; the Game Master could open only the one pack file for questions 10 to 14. Every bold part was in the answers. Question 12 also named the Check Overwatch Score action and the 2D6 every 15 minutes; question 14 also gave hot-sim Initiative and dumpshock when the drone is destroyed; both right. |
