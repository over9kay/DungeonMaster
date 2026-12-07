# Shadowrun – combat

Fights are fast and lethal. Run them as a loop of Initiative, actions and the DADA steps below. This file is the core's combat chapter (Core pp. 158-197) without vehicles. Vehicles, chases, gunnery and sensor targeting: `rigging.md`. Healing, fire, falling, fatigue, toxins and barriers in full: `hazards.md`. Astral combat: `magic.md`; cybercombat: `matrix.md`. Optional: see `options-runandgun.md`.

## The Combat Turn (Core p. 158-161)

A Combat Turn is 3 seconds (20 turns = 1 minute).

1. Everyone rolls **Initiative**: runners, NPCs, critters, spirits, drones, IC.
2. **Initiative Pass**: the highest score acts first, then on down.
3. **Action Phase**: the acting character declares and resolves their actions. Anyone with a delayed action who wants in says so now.
4. When all have acted, every score drops by 10. Those still above 0 act in another pass.
5. When nobody is above 0, a new Combat Turn starts with fresh rolls.

- **Ties**: higher Edge, then Reaction, then Intuition, then a coin. Or let them act at the same moment.
- A score of 0 or less: no Action Phase, but one Free Action per pass, and the free Defense Test still works (p. 160).

### Initiative (Core p. 159-161)

**Score = Initiative attribute + Initiative Dice rolled.** Never more than 5D6.

| Mode | Attribute | Dice |
|---|---|---|
| Physical | Reaction + Intuition | 1D6 + augmentations |
| Astral | Intuition x 2 | 2D6 (ruling, see below) |
| Matrix AR, Rigging AR | Reaction + Intuition | 1D6 |
| Cold-sim VR | Data Processing + Intuition | 3D6 |
| Hot-sim VR | Data Processing + Intuition | 4D6 |

Ruling: the Initiative table (p. 159) and its example (p. 160) give astral 2D6; the projection box (p. 314) says "+2D6 (3D6 total)". Play Intuition x 2 + 2D6 for a projecting or perceiving magician. Spirits keep their own (F x 2) + 3D6.

- **Changes mid-turn** (p. 160): a changed attribute moves the score by the difference at once; dice gained are rolled and added, dice lost rolled and subtracted. **Wounds** lower the score at once. No change gives an extra action.
- **Late joiner**: rolls as normal, then takes 10 off per pass already over.
- **Edge** (p. 160-161): **Seize the Initiative**, act first in every pass this turn (several seizers go by score); **Blitz**, roll 5 Initiative Dice this turn.
- **Delaying** (p. 161): keep your score and step in at any lower score, before, after or with the one acting, at -1 die. Unused, you lose 10 at the pass's end as usual. You may delay into the next pass and go first there.
- **Timed items** go off on the setter's chosen score and pass; they lose ties.

## Movement (Core p. 161-163)

Movement counts for the whole Combat Turn, not per pass.

| Metatype | Walk | Run | Sprint, per hit |
|---|---|---|---|
| Elf, human, ork | Agility x 2 m | Agility x 4 m | +2 m |
| Dwarf, troll | Agility x 2 m | Agility x 4 m | +1 m |

- Past your Walk rate you are **running** for the rest of the turn: a Free Action in each pass you run, and -2 dice on everything you do but sprinting.
- **Sprint** (Complex): Running + Strength [Physical]. Each hit adds to the turn's Run rate. At most half your Running skill (round up, minimum 1) Sprint tests per turn. Sprinting phase after phase brings fatigue (`hazards.md`).
- **Charging** into melee while running: +2 dice in all (the -2 for running is ignored).
- **Shooting at a running target**: -2 dice; at a sprinting target: -4.
- Ruling: the Defense Modifiers table also gives a running defender +2 (p. 189-190). Use one of the two, not both: the attacker's -2 or -4.

## Actions (Core p. 163-168)

An Action Phase gives **two Simple Actions or one Complex Action**, plus **one Free Action** (usable later in the pass if unspent). Only **one attack** per phase, except with Multiple Attacks. Something not listed: you judge which action it is most like.

**Free**: call a shot; change a device's mode by DNI (smartgun mode or choke, cyberware); drop an object; drop prone (not when surprised); eject a smartgun clip; gesture (others read it with Intuition (2)); Multiple Attacks; run; speak one short phrase.

**Simple**:
- Fire SS, SA, BF, or a 6-round FA burst; fire a bow; throw a weapon.
- Ready a weapon (small throwing weapons: half Agility, round up, per action); insert or remove a clip (one each); change a gun's mode by hand.
- **Quick Draw**: Weapon skill + Reaction [Physical] (3), (2) from a quick-draw holster: draw and fire as one Simple Action. A miss: drawn, no shot. A glitch: stuck or dropped, no more actions. Holstered pistol-size weapons and small throwing weapons only.
- **Take Aim**: +1 die or +1 Accuracy each, cumulative across phases, up to half Willpower (round up). Any other action, even a Free one, loses it. With a scope or image magnification the first aim only switches it on.
- **Take Cover** (not when surprised); observe in detail (Perception); pick up or put down; use a simple device.
- **Stand up**; wounded: Body + Willpower (2), wound modifier applies.
- Magic: activate a focus, shift perception, call, command or dismiss a spirit, reckless spellcasting.

**Complex**: melee attack; SB, LB, 10-round FA, suppressive fire; fire a mounted weapon; load and fire a bow; sprint; use a skill; cast, summon, banish, project; most Matrix actions; rigger jump in.

**Reloading** (p. 163): a removable clip (c) out or in, or nocking an arrow, is Simple. Everything else is Complex: speed loader, filling a clip, break action (b, 2 rounds), belt, drum (d), internal magazine (m) or cylinder (cy) at (Agility) rounds, muzzle-loader (ml).

### Interrupt Actions (Core p. 167-168, p. 188-192)

Taken outside your phase, paid at once from your score, only if the score covers the full cost. None before your first phase if you are surprised.

| Interrupt | Cost | Effect |
|---|---|---|
| **Full Defense** | -10 | +Willpower to **every** Defense Test until the end of the turn, ranged and melee. Can be declared as the attack comes. Stacks with one of the others. |
| **Dodge** | -5 | +Gymnastics to one **melee** Defense Test; limit Physical. |
| **Parry** | -5 | Melee weapon in hand: +that weapon skill to one melee Defense Test; limit Physical. Weapon focus dice count. |
| **Block** | -5 | Empty hands: +Unarmed Combat to one Defense Test against an unarmed or melee attack; limit Physical. |
| **Hit the Dirt** | -5 | Caught by suppressive fire with no Free Action left: drop prone and skip the Reaction + Edge test. |
| **Intercept** | -5 | Melee attack out of turn (see Interception). |

Against ranged attacks there is only the free Defense Test and Full Defense (p. 188).

## The attack: Declare, Attack, Defend, Apply (Core p. 172-173)

Every attack is an Opposed Test.

1. **Declare** the attack, and the defender declares any Interrupt defence.
2. **Attack**: skill + attribute ± modifiers [limit].
   - Ranged: weapon skill + Agility [Accuracy]. Melee: combat skill + Agility [Accuracy]. Unarmed: Unarmed Combat + Agility [Physical].
3. **Defend**: Reaction + Intuition ± modifiers, no limit, free.
   - Attacker has more hits: it hits; the extra hits are **net hits**.
   - **Tie: a grazing hit.** No damage, but contact: contact toxins, shock gloves, touch spells still work. A touch-only attack wins ties (p. 187).
   - Defender has more: a miss.
4. **Resist**:
   - **Modified DV** = weapon DV + net hits. **Modified Armor** = Armor + AP (AP is usually negative).
   - Modified DV **lower than** modified Armor: Physical damage becomes **Stun**.
   - Roll **Body + modified Armor** (just Body if the Armor is 0 or less). Each hit takes 1 off the DV; 0 means no damage.
   - **No wound modifier on this roll.**
5. **Apply**: each point left is one box. Check knockdown and the damage type's extra effects.

**Armour** (p. 168-169):
- Only the best piece worn counts.
- "+" pieces (helmet, shield) add to it, up to Strength in total. Every 2 full points of "+" over Strength: -1 Agility and Reaction.
- A positive AP raises armour only on a target wearing armour.
- Upgrades (fire resistance, non-conductivity, chemical protection) add their rating against their own damage type.

**Accuracy** (p. 168): combat-made melee weapons about 5; improvised 4; unwieldy objects (chair, barstool) 3; improvised ranged 3; damaged or broken -1 (minimum 1). Unarmed and things used in unarmed attacks use the Physical limit.

## Ranged combat (Core p. 173-183)

### Environment (p. 173-175)

Take the **single worst** condition. Two or more tied for worst: go one row worse. Two or more at -6: -10. Light is judged where the target is: a lit target in the open costs a shooter in the dark nothing; a target in the dark costs the shooter in daylight the full penalty.

| Modifier | Range | Wind | Light / glare | Visibility (rain, fog, smoke) |
|---|---|---|---|---|
| 0 | Short | none or a breeze | full light / no glare | clear |
| -1 | Medium | light | partial light / weak glare | light |
| -3 | Long | moderate | dim light / moderate glare | moderate |
| -6 | Extreme | strong | total darkness / blinding glare | heavy |

**Compensation is the player's job**: you state the conditions, they name their gear (p. 173-175).

| Gear | Effect |
|---|---|
| Flare compensation | glare two rows up |
| Image magnification | range one category better (needs Take Aim) |
| Low-light vision | partial and dim light count as full light |
| Thermographic vision | visibility and light one row up (not thermal smoke) |
| Tracer rounds (FA) | wind worse than light winds and range worse than Short one row up |
| Smartlink | wind one row up |
| Sunglasses | glare one row up, but light one row down |
| Ultrasound | visibility one row up; ignores light within 50 m |

### Range in metres (p. 185)

| Weapon | Short 0 | Medium -1 | Long -3 | Extreme -6 |
|---|---|---|---|---|
| Taser | 0-5 | 6-10 | 11-15 | 16-20 |
| Hold-out, light pistol, machine pistol | 0-5 | 6-15 | 16-30 | 31-50 |
| Heavy pistol | 0-5 | 6-20 | 21-40 | 41-60 |
| SMG, shotgun (slug) | 0-10 | 11-40 | 41-80 | 81-150 |
| Assault rifle | 0-25 | 26-150 | 151-350 | 351-550 |
| Shotgun (flechette) | 0-15 | 16-30 | 31-45 | 46-60 |
| Sniper rifle | 0-50 | 51-350 | 351-800 | 801-1,500 |
| Light machinegun | 0-25 | 26-200 | 201-400 | 401-800 |
| Medium/heavy machinegun | 0-40 | 41-250 | 251-750 | 751-1,200 |
| Assault cannon | 0-50 | 51-300 | 301-750 | 751-1,500 |
| Grenade launcher | 5-50 | 51-100 | 101-150 | 151-500 |
| Missile launcher | 20-70 | 71-150 | 151-450 | 451-1,500 |
| Bow (STR = bow rating) | 0-STR | to STR x 10 | to STR x 30 | to STR x 60 |
| Crossbow light / medium / heavy | 0-6 / 0-9 / 0-15 | 7-24 / 10-36 / 16-45 | 25-60 / 37-90 / 46-120 | 61-120 / 91-150 / 121-180 |
| Thrown knife | 0-STR | to STR x 2 | to STR x 3 | to STR x 5 |
| Shuriken | 0-STR | to STR x 2 | to STR x 5 | to STR x 7 |
| Grenade standard / aerodynamic | 0-STR x 2 | to STR x 4 | to STR x 6 / x 8 | to STR x 10 / x 15 |

The book prints flechette Extreme as 45-60; read it as 46-60.

### Attacker modifiers (p. 176-178)

| Situation | Dice |
|---|---|
| Firing from cover with an imaging device | -3 |
| Firing a handheld weapon from a moving vehicle | -2 |
| Attacker in melee | -3 |
| Attacker running | -2 |
| Off-hand weapon (also two guns at once) | -2 |
| Attacker wounded | wound modifier |
| Blind fire (target position unknown; replaces darkness) | -6; -10 with strong wind or Extreme range |
| Called shot | -4 |
| Previously aimed (Take Aim) | +1 die or +1 Accuracy per aim |
| Wireless smartgun | +1 (gear), +2 (implanted); with Take Aim, each aim gives both bonuses |

### Recoil (p. 175-176)

Recoil belongs to the shooter, not the gun. Two guns add their bullets together.

- **Compensation** = 1 (free) + Strength / 3 (round up) + the RC of every gun ready in hand.
- **Penalty** = all bullets fired in the streak, this attack included, minus Compensation; if the result is above 0, take it off the attack pool.
- The streak runs across phases and turns. It ends when the shooter takes a Simple or Complex Action that is not shooting.
- **SS** weapons build no progressive recoil (only with Multiple Attacks).
- **Mounted** weapons: RC = the vehicle's Body + the weapon's RC.

### Firing modes (p. 178-180)

| Mode | Action | Rounds | Defender |
|---|---|---|---|
| SS single shot | Simple | 1 | 0 |
| SA semi-auto | Simple | 1 | 0 |
| SB semi-auto burst | Complex | 3 | -2 |
| BF burst | Simple | 3 | -2 |
| LB long burst | Complex | 6 | -5 |
| FA full auto, Simple | Simple | 6 | -5 |
| FA full auto, Complex | Complex | 10 | -9 |
| Suppressive fire | Complex | 20 | Reaction + Edge test |

- Bursts add no attack dice; they take dice from the defender.
- **Not enough bullets**: the defence modifier shrinks by 1 for each bullet short.

**Suppressive fire** (p. 179-180):
- A triangle from the shooter out to a chosen distance (up to the weapon's range), 10 m wide at the end, 2 m high. No recoil. Roll weapon skill + Agility [Accuracy]; note the hits. It lasts to the end of the turn while the shooter does nothing else and stays put.
- Everyone in or next to it who knows of it: **-hits dice on all actions**.
- Anyone in it, not prone or behind full cover, or moving into or out of it: **Reaction + Edge (+Willpower on Full Defense), threshold = the hits**, using the Edge **rating**. Failing: the weapon's base DV (with ammo changes), resisted as usual. Or drop prone with the Free Action, or Hit the Dirt; standing or moving again means a new test.
- Overlapping zones: the highest penalty only, but a test per zone, each at a further -1. Short of 20 rounds: 1 m narrower per 2 bullets short.

### Shotguns, bows, crossbows (p. 180-183)

**Shot (flechette) rounds**; the choke is a Simple Action, Free if smartlinked. Medium and wide spreads allow no called shots.

| Choke | Short | Medium | Long | Extreme |
|---|---|---|---|---|
| Narrow | defence -1 | defence -1 | defence -1 | defence -1 |
| Medium | -1 DV, def -3, 2 targets in 2 m | -3 DV, def -3, 3 in 4 m | -5 DV, -1 Acc, def -3, 4 in 6 m | -7 DV, -1 Acc, def -3, 6 in 8 m |
| Wide | -3 DV, def -5, 2 in 3 m | -5 DV, def -5, 3 in 6 m | -7 DV, -1 Acc, def -5, 4 in 9 m | -9 DV, -1 Acc, def -5, 6 in 12 m |

- **Bows**: -3 dice per point of Strength below the bow's rating. DV uses the lower of bow and arrow rating.
- **Crossbows**: reload themselves from a 4-bolt internal magazine.

### Grenades, rockets, explosives (p. 181-183, p. 435-436)

1. **Throw**: Throwing Weapons + Agility [Physical] (3), Simple Action, with range and the usual modifiers. **Launch** (grenade launcher, rocket, missile): Heavy Weapons + Agility [Accuracy] (3), also a Simple Action.
2. **Scatter** if the threshold is missed:
   - Direction: 2D6 around the line of fire. 7 = on past the spot; 2 or 12 = back towards the thrower.
   - Distance in metres: standard grenade 1D6, aerodynamic 2D6, grenade launcher 3D6, missile 4D6, rocket 5D6, minus the hits. 0 or less: right on the spot.
3. **Blast**: the DV drops by the Blast value per metre from the blast point. Defenders roll at -2 (area effect), then resist.
4. **Triggers**:
   - **Timer**: goes off next turn at the thrower's score at the throw minus 10.
   - **Motion sensor**: goes off on impact. No net hits: full scatter, then it explodes. A glitch doubles the scatter. A critical glitch blows up at the thrower.
   - **Wireless link**: the thrower sets it off with a Free Action by DNI, and scatter is less (ruling: the core names no figure; take 1 die off the scatter; an airburst link on a launcher makes it 2 m per net hit, p. 431). Without DNI: a Simple Action in a later phase, normal scatter.
- **Launchers** arm after 5 m (p. 182; disarming: Armorer + Logic [Mental] (4, 10 minutes)), rockets and missiles after 10 m (p. 435). Ruling: 5 m for launched grenades, 10 m for rockets and missiles.
- **Confined space** (p. 183): if the walls hold (`hazards.md`), the blast bounces back; caught going out and coming back, add the two DVs.
- **Simultaneous blasts** on one target: highest DV + half of each lower one; best AP, 1 better per extra blast.

| Grenade | DV | AP | Blast |
|---|---|---|---|
| Fragmentation | 18P (flechette) | +5 | -1/m |
| High explosive | 16P | -2 | -2/m |
| Flash-bang | 10S | -4 | same DV over 10 m radius |
| Gas | per the toxin (`hazards.md`) | – | 10 m radius, about 4 turns |
| Smoke, thermal smoke | – | – | 10 m radius, about 4 turns, visibility modifiers |

- A **flash-pak** gives -4 to attacks by anyone looking towards it (-2 with flare compensation goggles, -1 with cybereye flare compensation).
- Ruling: the smoke text says diameter, the table radius; use 10 m radius.
- **Explosives** (p. 436): DV = rating (+1 per hit on Demolitions + Logic [Mental]) x the square root of the kilograms (round down). Blast -2/m, or -1/m directional (a 60° cone). Placed on the target: its armour is halved; otherwise AP -2.

## Melee (Core p. 184-188)

Combat skill + Agility [Accuracy] (unarmed: [Physical]) against Reaction + Intuition. Net hits add to DV. **Unarmed DV = (Strength)S.**

- **Reach** 1-4. Compare the two: each net point for the attacker is -1 to the defence, each net point for the defender +1. Trolls add 1 natural Reach to any weapon.
- **Non-lethal with a blade**: against an armoured foe, a called shot that changes the damage type (the core names none; ruling: Splitting the Damage, so half goes to Stun); against an unarmoured foe, use it as a club (Clubs, Accuracy 3, no Reach).
- **Environment**: only Visibility and Light count; if both fighters suffer the same, you may ignore it.

| Melee modifier | Dice |
|---|---|
| Attacker charging (running into melee) | +2 |
| Superior position (behind, above, firm footing, on top in a grapple) | +2 |
| Touch-only attack (and it wins ties) | +2 |
| Friends in melee (however many) | +1, or Melee Teamwork instead |
| Opponent prone or subdued | +1 |
| Attacker prone | -1 |
| Off-hand weapon | -2 |
| Called shot | -4 |
| Several targets | split the pool |

**Melee Teamwork** (p. 188):
- A helper spends a Complex Action on combat skill + Agility [Accuracy], with all modifiers, against the foe's Intuition.
- The net hits become bonus dice for the next ally's attack on that foe, or for the next helper's own teamwork roll.
- At most three teamwork attacks before a real attack.

## Defending (Core p. 188-192)

| Defence modifier | Dice |
|---|---|
| Inside a moving vehicle | +3 |
| Prone (only vs melee or a shooter within 5 m) | -2 |
| Unaware of the attack | no Defense Test |
| Wounded | wound modifier |
| Attacker's net Reach / defender's net Reach | -1 / +1 per point |
| Receiving a charge (with a delayed action ready for it) | +1 |
| Already defended since your last Action Phase | -1 per earlier defence, cumulative |
| Flechette narrow / medium / wide spread | -1 / -3 / -5 |
| Burst or semi-auto burst | -2 |
| Long burst or Simple full auto | -5 |
| Complex full auto | -9 |
| In melee, targeted by a ranged attack | -3 |
| Good cover (over half hidden) | +4 |
| Partial cover (a quarter to half hidden) | +2 |
| Area effect (grenade, area spell) | -2 |

- **Unaware**: no defence; a plain Success Test. Someone already in the fight is not unaware: the attacker gets superior position instead.
- **Cover** needs Take Cover. A prone target 20 m or more away has good cover. Against a fully hidden target, good cover and blind fire both apply. Objects in cover get a defence pool too. Cover also counts against indirect spells.
- **A tie against a target in cover** hits the cover; damage passes only if the barrier is pierced (`hazards.md`).
- **Shooting into melee**: if the target out-rolls the shot, the shooter's allies in that melee defend against its hits, same modifiers.

## Surprise (Core p. 192-194)

When an ambush or a sudden arrival is possible, **everyone** rolls **Reaction + Intuition (3)**, no limit.
- A secret Perception Test first may alert someone: **+3**. Combat Sense always gets that Perception Test, which can still fail.
- **Ambushers** lying in wait: **+6**; if they watch their targets coming, they are simply not surprised.
- **Failure**: -10 to the score, and surprised until your next Action Phase: no Defense Test, nothing that affects or answers those who surprised you, no Free or Interrupt Actions before that phase. Unrelated acts are fine (ready a weapon, not fire it).
- **1 Edge** buys the Defense Tests back, not the 10. **Glitch**: you startle. **Critical glitch**: no action in your first phase; joining later costs both -10s.
- Objects, programs, IC and foci cannot be surprised.

## Special actions (Core p. 194-197)

**Interception** (p. 194): someone passes within 1 m + Reach of you without attacking you, or leaves melee with you. Pay -5 Initiative for a melee attack out of turn (a gun can serve as a club). Damage after resistance of at least their Body stops them. The prone cannot intercept. To slip past: a Complex Action with the move, Agility + Gymnastics [Physical] (1); each hit over 1 passes one opponent.

**Knockdown** (p. 194):
- Damage from one attack, after resistance, **greater than the Physical limit**: knocked prone (a forced, free Drop Prone).
- **10 or more boxes**: always knocked down.
- Gel rounds count the Physical limit as 2 lower here.

**Subduing** (p. 195):
- An Unarmed Combat attack that hits: if Strength + net hits **exceeds** the target's Physical limit, they are grappled. This does no damage.
- To break free: a Complex Action, Unarmed Combat + Strength [Physical] with a threshold of the grappler's net hits. Until then no physical actions; they count as prone.
- The grappler holds with a Complex Action each phase, and with it may:
  - tighten: another Unarmed attack at +2 (superior position); net hits add to the hold, the defender's net hits subtract;
  - hurt: Stun DV = Strength, no test, resisted with armour;
  - throw down: as the Knock Down called shot, at +2.

**Called shots** (p. 195-196): a Free Action with the attack and **-4 dice**. Pick one:

| Called shot | Effect |
|---|---|
| Blast out of hands | No damage; the item lands (net hits - 1) m from the target, flung away from the shooter. |
| Dirty trick | At least 1 net hit: -4 dice on the target's next action. |
| Harder knock | A Stun weapon does Physical, same DV. |
| Knock down (melee only) | Declared first. If it hits and Strength + net hits exceeds the target's Physical limit, they fall; no damage. The attacker may follow them down. On a glitch the attacker falls too; on a critical glitch only the attacker falls. |
| Shake up | Damage as normal, and -5 Initiative even if all damage is resisted; below 0 loses their next phase this pass. |
| Splitting the damage | The target must wear armour that the attack's AP does not overmatch (the core forbids APDS against armour clothing; GM's call). Half to Stun, half to Physical, Stun takes the odd box. If the modified DV is below the modified Armor: half damage, all Stun. |
| Trick shot | Out of combat only. Its hits become bonus dice on a later Intimidation Test by the shooter or a known ally. |
| Vitals | +2 DV. |

**Multiple Attacks** (p. 196): a Free Action with an attack action: a gun in each hand, a burst or several thrown weapons at targets in Short or Medium range, a melee attack on several foes, a split spell.
- Work out the whole pool with every modifier and the recoil of all the bullets, then split it as evenly as you can; resolve each attack on its own.
- Edge dice go in before the split; one Second Chance rerolls both pools. At most half the combat skill (round up) attacks.

**Dead Man's Trigger** (p. 197): about to fall unconscious or die. You need:
1. an Initiative score of 1 or more left this turn;
2. 1 Edge spent;
3. a passed Body + Willpower (3).

Then you get one last action of any kind, with a Free Action, but no movement.

## Damage, monitors and dying (Core p. 169-170, p. 209)

- **Physical monitor** = 8 + Body / 2; **Stun monitor** = 8 + Willpower / 2 (round up).
- **Wound modifier**: -1 per full 3 boxes on each monitor, the two added. It counts on every test except those that reduce damage (damage resistance, drain, toxin resistance, resisting direct combat spells). It also lowers Initiative.
- **Stun full**: unconscious. More Stun spills into Physical, 1 box for every 2 full boxes over.
- **Physical full**: dying. More damage fills **Overflow**, up to Body boxes; one box past that is death.
  - Unstabilised, the runner takes another box every (Body) minutes.
  - **Stabilize**: First Aid + Logic [Mental] (3) or Medicine + Logic [Mental] (3), situational modifiers apply. Each retry is at a further -2. Medkits help; the Stabilize spell works, Heal does not.
  - Full rules and later healing: `hazards.md`.

**Special damage** (p. 170-172; in full in `hazards.md`): **electricity** that does damage also costs -5 Initiative at once and -1 die for 1 turn; **fire** may set the target alight; **acid** eats armour; **cold** may break it; **falling** over 3 m is DV = metres, AP -4.

## At the Table

Scores go on screen with `scores`. `next_pass` takes 10 off everyone, `new_round` starts a new Combat Turn with new scores, and `first` is Seize the Initiative. The Table's notes say more. What this file adds:

- **Initiative costs** are `score_changes`: Dodge, Parry, Block, Hit the Dirt and Intercept `by:-5`, Full Defense `by:-10`. An electrical hit and Shake Up are `by:-5`; failing a Surprise Test is `by:-10`; a late joiner comes in with 10 off per finished pass. Scores stop at 0 on screen, so refuse an interrupt the score cannot pay for in full.
- **Defense Test**: the player's "Two attributes" row, Reaction + Intuition, no limit. Full Defense, Dodge, Parry or Block go on the dice modifier as +Willpower or +skill; Dodge, Parry and Block also take limit Physical. Every defence modifier above (cover, burst, earlier defences) goes on the dice modifier too.
- **Initiative**: the Initiative buttons roll the dice only. Add the base from the runner's Initiative line (Reaction + Intuition) and take off the wound modifier before you set the score: 9 + 2d6 rolling 8, with wounds -1, is 16.
- **Resisting damage** is Body + Armor: the single Body row, the modified Armor (AP taken off) stepped onto the dice modifier, no limit. The tray adds the wound modifier by itself: the player **waives it**, because wounds never count on resisting damage; the label then shows `wounds waived`.
- **Suppressive fire**: the Reaction + Edge test has no row of its own: the player picks Reaction and steps the Edge rating (whatever points are left) onto the dice; no limit.
- **Declared, the GM handles it**: Blitz, Seize the Initiative and Dead Man's Trigger (take the Edge off `party.md` yourself), delayed actions, split pools for Multiple Attacks (have the player roll each part with the dice set by hand), scatter (your own dice), grappling.
- **Damage** goes on the runner's `Physical:` and `Stun:` lines in `party.md`. Add `Overflow: 0/<Body>` only once the runner is dying. Take it off again once the runner is stable and back within the monitor (`hazards.md`).
- The one-line status at the end of each pass: the scores, each runner's Edge, Physical and Stun, and the opponents still standing.
