# Shadowrun, Fifth Edition – optional rules: Run & Gun

*Run & Gun* (R&G) is the combat supplement: new actions, a long list of called shots, martial arts, team tactics, demolitions, gear qualities and a big gear catalogue. Page cites are printed pages (R&G p. N). The core rule each option changes lives in `combat.md`, `gear.md`, `skills.md` or `hazards.md`; this file only says what R&G adds or changes. Open it when a fight, a bomb or a martial artist needs it.

## Switching this on

Nothing here is in play unless the group agreed it at session zero (or later, between runs). Write what you switched on under "How we play" in the campaign's `world.md`, one line per option, for example `R&G: new actions and interrupts, martial arts, called shots by location; RG3 and RG6 on; demolitions on`. You can switch on single parts: the six numbered options RG1–RG6 (R&G p. 107) are meant to be named one by one ("RG1 and RG4 are on"), and everything else in this file is its own block. When a switched-on option and the core disagree, the option wins; when it is off, the core rule stands. Tell the players before the first fight what is on, so nobody plans around a rule that is not there.

R&G calls its new actions "not optional" (R&G p. 119). At this table they are still a block the group switches on, because the pack plays the core as written by default.

## How these options look on the Table

- Every roll is still a pool in the tray: the player adds the option's bonus or penalty as dice with the modifier, and steps the limit when a weapon's Accuracy changes.
- An interrupt action that costs Initiative is a score change in `update_fight`: `score_changes: [{who, by:-5}]` (or −7, −10). Put a lasting state on as a condition ("Clinched", "Pinned", "Slowed", "Winded", "Blinded").
- Edge spent on an R&G Edge use (Lucky Move, Miracle Shot, Lucky Duck, Sixth Sense, Lucky Cover) has no button: it is declared, and the player or you take the point off the Edge line in `party.md`.
- Combat maneuvers, martial arts techniques, called-shot effects and demolitions are declared: you handle them and say the numbers aloud.

## The six combat options RG1–RG6 (R&G p. 107–110)

Each makes fights deadlier, safer, more detailed or faster. Pick any mix.

### RG1: No attack limit per Action Phase (R&G p. 107–108)

- The core allows only one attack per Action Phase, even with two Simple Actions. RG1 removes that limit for ranged attacks: two Simple Actions may be two shots.
- Melee is unchanged: melee attacks are Complex Actions anyway.
- Track progressive recoil strictly (`combat.md`): it is the brake on this option. Recoil keeps building until the shooter spends an action not firing that weapon.

### RG2: Target size modifiers (R&G p. 108)

The attacker's pool changes with the size of what is shot at. For metahumans and critters the size comes from Body + Strength.

| Size | Attack pool | Typical target |
|---|---|---|
| Minuscule | −3 | microdrones |
| Tiny | −2 | minidrones, a lock, a hinge, a keypad |
| Small | −1 | a person with Body + Strength 2–4; small drones |
| Average | ±0 | Body + Strength 5–10; medium drones |
| Bulky | +1 | Body + Strength 11–15; vehicles, large drones |
| Large | +2 | Body + Strength 16 or more |
| Huge | +3 | a jumbo jet engine |

It stacks with called shots. Use it sparingly: every three extra attack dice is about one extra point of damage on average.

### RG3: Movement penalties by speed (R&G p. 108)

The faster someone moves in that Action Phase, the harder they are to hit with ranged attacks, and the worse they defend (they cannot react well at speed).

| Metres moved this Action Phase | Ranged attacks against them | Their own Defense Tests |
|---|---|---|
| 0–6 | 0 | 0 |
| 7–12 | −1 | 0 |
| 13–20 | −2 | −1 |
| 21–30 | −3 | −2 |
| 31–45 | −4 | −3 |
| 46–70 | −5 | −4 |
| over 70 | −6 | −5 |

With RG3 on, these replace the core's flat modifiers for a moving target and a moving defender. Vehicles at chase speed stay with the rules in `rigging.md`.

### RG4: Alternate Initiative (R&G p. 108–109)

- Everyone rolls Initiative as usual. The highest score acts; then that character's score drops by 10 at once, and the next highest score acts, which may be the same character again.
- When every score is 0 or less, the Combat Turn ends and everyone rolls again.
- Effects to warn the group about: very fast characters may act two or three times before slow ones act at all; a fast character may act before the ambushers even when Surprised; someone who joins late with a high score can take over the fight; defence actions that cost Initiative hurt slow characters badly.
- On the Table: do not use `next_pass`. After each character's action, lower that character alone with `update_fight` `score_changes: [{who, by:-10}]`, then name the new highest score. Use `new_round` when nobody is above 0.

### RG5: Putting bullets around armour (R&G p. 109–110)

- Armour no longer adds dice to the Damage Resistance Test. Instead, apply the attack's AP to the target's armour first; what is left is a dice penalty on the Attack Test.
- The target resists damage with Body alone.
- Damage keeps its type (Physical stays Physical; the core rule that turns low Physical damage into Stun does not apply). A miss is a miss; there are no grazing hits.
- Any hit with an injection weapon (dart, needle) delivers its payload, even if the target resists all the damage.
- On the Table: the shooter rolls with the armour penalty as negative dice; the target rolls Body with no armour stepped on (the label shows `Test: Body, wounds waived`).

### RG6: Damage for no defence (R&G p. 110)

When the modifiers push a target's Defense Test pool below 0 dice, every two dice below 0 add +1 DV to the attack. Example: a defence of Reaction + Intuition 6 against full auto (−9) and a wound modifier of −1 ends at −4, so the attack gets +2 DV. This makes bursts and full auto against helpless or restrained targets lethal.

## Reminders R&G stresses from the core (R&G p. 110)

These are core rules, not options; R&G lists them because they get forgotten. The rule texts are in `combat.md`.

- Unaware targets get no Defense Test; you may allow a Perception Test to notice the attack first.
- Progressive recoil: the free point plus Strength-based compensation, then −1 per extra round, until the shooter pauses.
- Knockdown: *Run & Gun's* wording, damage boxes at or above the Physical limit (the core says more than, `combat.md`; with this book on, play at or above), knock the target prone (gel rounds count the limit as 2 lower).
- Getting up while wounded: Body + Willpower (2) to stand.
- Suppressive fire, full defence, surprise and entering combat late as in `combat.md`.
- Melee teamwork: one fighter rolls his melee skill + Agility [Accuracy] against the target's Intuition; each net hit is a bonus die for whoever attacks that target next.

## New actions (R&G p. 119–126)

"Martial arts" below means the action may only be used by a character who has learned it as a technique of a martial arts style (see Martial arts). Anyone may try it once per Combat Turn by spending Edge (Lucky Move).

### Firearms actions

| Action | Type | Effect |
|---|---|---|
| **Aimed Burst** (R&G p. 119) | Complex | A burst-capable weapon (not semi-auto burst) fires 3 rounds; the defender does not get the burst's −2, the attack gets +1 DV instead. Counts for recoil. |
| **Double-Tap** (R&G p. 120) | Complex | A semi-automatic weapon fires 2 rounds; no defence penalty, +1 DV. Counts for recoil. |
| **Brain Blaster** (R&G p. 119) | Complex | Full auto narrowed to one spot: 6 rounds, +2 DV. Counts for recoil. |
| **Enhanced Suppression** (R&G p. 120) | Complex | Suppressive fire whose zone is only 5 m wide at the far end (not 10 m) but tall: people in it cannot avoid it by dropping prone. Only the Lucky Cover Edge use saves them from the roll; the usual suppression penalties apply. |
| **Flechette Suppressive Fire** (R&G p. 120–121) | Complex | Suppressive fire with flechette ammunition: nobody can avoid it by dropping prone, and the zone gets wider by choke setting (see below). |

**Flechette Suppressive Fire by choke** (R&G p. 121). A narrow spread gives only the Enhanced Suppression effect and the normal suppressive fire. Medium and wide spreads change the attack by range:

| Spread | Range | DV | Accuracy | Defence | Extra width |
|---|---|---|---|---|---|
| Medium | Short | −1 | – | −3 | +4 m |
| Medium | Medium | −3 | – | −3 | +8 m |
| Medium | Long | −5 | −1 | −3 | +12 m |
| Medium | Extreme | −7 | −1 | −3 | +16 m |
| Wide | Short | −3 | – | −5 | +6 m |
| Wide | Medium | −5 | – | −5 | +12 m |
| Wide | Long | −7 | −1 | −5 | +18 m |
| Wide | Extreme | −9 | −1 | −5 | +24 m |

### Close combat actions

| Action | Type | Effect |
|---|---|---|
| **Ballestra** (R&G p. 119), clubs or blades, martial arts | Complex | A lunge: +1 Reach for this attack; afterwards −1 on Defense Tests and no active defences until your next Action Phase. |
| **Clinch** (R&G p. 119–120), martial arts | Simple | Opposed Gymnastics + Agility [Physical] vs. Reaction + Intuition. On success you hold each other: neither can move away (you may move up to 2 m together per action). The clincher has Superior Position. Both sides lose Reach bonuses; melee weapons take a penalty equal to their Reach; firearms used by either side take a penalty equal to the clinch's net hits. The holder may let go as a Free Action; the other may then interrupt (−5 Initiative) to keep the clinch and take Superior Position with a new Gymnastics + Agility test at +1 die (the holder gets no Superior Position bonus on that test). A clinch leads into subduing, a knockdown called shot or a throw. |
| **Escape** (R&G p. 120; Core p. 195) | Complex | Break a subdual or clinch: Unarmed Combat + Strength [Physical]; the threshold is the hold's net hits. |
| **Evade** (R&G p. 120; Intercept: Core p. 194) | Complex | With your movement: Agility + Gymnastics [Physical] (1). Each net hit lets you pass one opponent in interception range without being intercepted (unless they know Shadow Block). |
| **Finishing Move** (R&G p. 120), close combat, martial arts | Special Complex; −10 Initiative and 1 Edge | Declare it, then attack. If the attack damages, make an immediate second attack on the same target at +2 dice (a taunt as a Free Action is allowed). Once per Combat Turn. |
| **Flying Kick** (R&G p. 121), martial arts | Complex | Start at least 1 m away and move in: +1 Reach and +1 die on the unarmed attack. If it fails: −1 on Defense Tests until your next Action Phase. |
| **Full Offense** (R&G p. 121), martial arts | Complex | +2 dice on the close combat attack and −5 Initiative; no defensive interrupts (Block, Dodge, Parry, Full Defense …) for that Action Phase. |
| **Half Sword** (R&G p. 121), blades with Reach 1+, martial arts | Complex | Grip the blade to pierce armour: on a hit, the weapon's AP improves by 2 for the attack (AP −1 becomes −3). On a miss: −2 on your next action (not defence) and no Parry or Block until your next Action Phase. Either way you must Ready Weapon before the next attack. Not with two weapons. |
| **Haymaker** (R&G p. 121), close combat, martial arts | Complex | A wild swing: the defender gets +2 dice; on a hit, +1 DV. |
| **Herding** (R&G p. 121–122), martial arts | Complex | A close combat attack that does no damage: move the opponent 1 m per net hit in a direction you choose, up to the lower Walk rate of the two. Several opponents with a split pool, each moved on their own net hits. |
| **Iaijutsu** (R&G p. 122), martial arts | Simple | Quick Draw any properly sheathed melee weapon; if it works, the attack with it this Action Phase is a Simple Action. |
| **Kip-Up** (R&G p. 122), close combat, martial arts | Simple | From prone: Agility + Gymnastics [Physical] (3). On success you stand and may attack someone within Reach in close combat, as a Simple Action. On failure you stay prone. |
| **Playing Possum** (R&G p. 122) | Complex (see Rulings) | Fake being badly hurt: Con + Charisma [Social] vs. Con + Charisma, or Performance + Charisma [Social] vs. Charisma + Willpower. +1 die per 3 boxes of damage you carry, and you ignore your wound modifier on this test. Your net hits become the threshold of a Perception Test each opponent you then attack must pass, or they are unaware and get no Defense Test. |
| **Pouncing Dragon** (R&G p. 122), close combat, martial arts | Complex | From Superior Position (above, opponent prone, or on top on the ground): your attack gets the Superior Position modifier and +2 DV; afterwards you lose the Superior Position. |
| **Pre-emptive Block / Dodge / Parry** (R&G p. 122) | Free, −5 Initiative, in your own Action Phase | Pay once and you may use Block (or Dodge, or Parry) against every attack for the rest of the Combat Turn without paying again. |
| **Push** (R&G p. 123), unarmed | Simple | Unarmed attack against someone in Reach: no damage; on success they are pushed out of your Reach (at least 1 m), where you choose; you may move up to your Walk rate. As an interrupt (−5 Initiative) against someone stepping into your Reach. Not while grappling or clinched. |
| **Shove** (R&G p. 123), unarmed | Simple | While running, an unarmed attack (like a charge), no damage. If you hit and Strength + net hits exceeds the target's Physical limit, they are pushed back 1 m per net hit in your direction of travel. If you hit but do not exceed it, you stop against them. If you miss, you fall prone. |
| **Sacrifice Move** (R&G p. 123) | Complex | As Shove, but compare Strength + Body + net hits; on success both of you end prone. |
| **Reading the Defense** (R&G p. 123), melee | Complex | While engaged: melee skill + Intuition [Mental] (3). Success: +3 dice on your next melee attack against that opponent. Failure: −1 on that attack instead; a glitch makes it worse; a critical glitch costs you −3 (or more) on your next Defense Test against anyone. |
| **Subduing** (R&G p. 123; Core p. 195) | Complex | As in the core; you must spend a Complex Action each Action Phase to keep it. The held opponent cannot take actions that need movement. Ending it is a Free Action. As an interrupt (−5 Initiative) against an opponent who just made a successful touch-only attack on you. |
| **Throw Person** (R&G p. 123), martial arts | Simple | Only from a clinch or subdual you hold, or as an interrupt (−10 Initiative) after a successful Block. Opposed unarmed attack. If you win and Strength + net hits exceeds the target's Physical limit, throw them up to net hits in metres (never more than your Strength − their Body, minimum 0, that is, at your feet). They take damage equal to the net hits (not the distance) and land prone, plus whatever is where they land. If you win but do not exceed the limit, nothing happens and the hold stays. If you lose, they are not thrown and escape your hold. |
| **Touch-only attack** (R&G p. 124; Core p. 187) | Complex | +2 dice, no damage, contact for the Action Phase. The toucher is easier to grab: −2 on defence against that opponent's grapple or clinch. A shock glove or stun baton can deal its damage by touch, without net hits adding DV, and then it is your only attack that phase. |

### Interrupt actions (R&G p. 124–126)

Interrupts are taken out of turn and cost Initiative score. The core ones stay as in `combat.md` (Block, Dodge, Parry −5; Full Defense −10; Intercept −5).

| Interrupt | Cost | Effect |
|---|---|---|
| **Counterstrike** (R&G p. 124), unarmed, martial arts | −7 | Instead of defending, roll Unarmed Combat + Reaction [Physical] against the attack. More hits than the attacker: you avoid the blow and hit back for your unarmed DV + net hits (resisted normally). Otherwise you resist the attacker's blow normally. |
| **Dive for Cover** (R&G p. 124) | −5 | When you are inside a suppressive fire zone: drop prone behind cover up to 4 m away. |
| **Reversal** (R&G p. 124), unarmed, martial arts | −7 | When held without Superior Position: unarmed attack with a threshold equal to the hits of the hold. Success: the hold stays but you now have Superior Position; if it was a grapple, you may subdue in your next Action Phase. |
| **Riposte** (R&G p. 125), armed melee, martial arts | −7 | Instead of defending, roll melee weapon skill + Reaction [Accuracy] against the attack. More hits: you avoid it and strike back with weapon DV + net hits. Otherwise you take the attacker's damage +2 DV (you were off balance). |
| **Right Back at Ya!** (R&G p. 124–125) | −10, plus an Agility test and a throw | Send a grenade back. You need enough movement left to reach it (a strict GM may make you commit before measuring; if you fall short, you only end up closer to the blast). Agility (2) to catch or pick it up, then a Throwing Weapons attack at −2. A wireless trigger may fire first. A motion-sensor trigger goes off on you at distance 0, though you may choose to intercept it anywhere on its path. |
| **Dive on the Grenade / Run for Your Life** (R&G p. 125) | −5 | Right after a thrown attack or an area indirect combat spell is rolled. Run: move away with your remaining movement (you may still be caught by a bad bounce). Dive: move to the grenade and drop prone on it; you take all its damage and nobody else takes any (a gas grenade's radius is halved instead). |
| **Sacrifice Throw** (R&G p. 125), martial arts | −10 | As Throw Person, but compare Strength + Body + net hits to the Physical limit; on success throw the target 1 + net hits metres (same maximum); both end prone. If you win but do not exceed the limit, both are on the ground, no damage. If you lose, you are prone and take damage equal to the opponent's net hits minus your Physical limit (possibly none). |
| **Protecting the Principal** (R&G p. 125) | −5 and 1 Edge | Move up to 2 m to stand between an attacker and a target and take the attack yourself: no Defense Test, only damage resistance. Once per Combat Turn. |
| **Shadow Block** (R&G p. 125–126), martial arts | −5 | When an opponent near you Dodges an attack (or Evades past you): Gymnastics + Agility [Physical] with a threshold of their net hits on the Dodge (or Evade). Each net hit you get removes one of their defence hits (or one opponent they slip past; you pick who may then strike, someone they passed within 5 m). |

**Example of Shadow Block** (R&G p. 126): the shooter gets 4 hits; the target dodges with 5 hits, 1 net hit. A friend of the shooter Shadow Blocks: threshold 1, she rolls 4 hits, 3 net. The target's 5 defence hits drop to 2, and the shot now hits with 2 net hits.

### New Edge uses (R&G p. 126)

All are declared (no Table button); take the point off by hand.

| Use | Cost | Effect |
|---|---|---|
| **Lucky Move** | 1 Edge | Use one martial arts technique you have not learned, once per Combat Turn. |
| **Miracle Shot** | 1 Edge | Remove up to 4 points of called-shot penalty from one called shot (a core −4 called shot becomes free). |
| **Lucky Duck** | 2 Edge | Spend your Edge for a teammate you can see or warn (comms count) after an attack on them is declared: the attack misses. |
| **Sixth Sense** | 1 Edge | Get a Defense Test even though you were unaware of the attack. |
| **Lucky Cover** | 1 Edge | Find cover that happens to be there: it shields you from suppressive fire (even enhanced or flechette suppression) or gives the cover bonus on defence against a normal attack. |

## More called shots (R&G p. 110–118)

All core called shots stay (`combat.md`). R&G adds new ones, makes some penalties other than −4, and lets martial arts techniques reduce them (each relevant technique −1). "Martial arts" again means the called shot needs martial arts training.

### General called shots

| Called shot | Penalty | Effect |
|---|---|---|
| **Blast out of Hand** (Core p. 195) | −4 | No damage; the weapon flies out of the hand. Some ammo shots add damage (Ammo Whammy). |
| **Break Weapon** (R&G p. 111), close combat, martial arts | −4 | The target weapon resists as a barrier (most weapons, guns included, are heavy material, Core p. 197). If you damage it: an Accuracy above 3 drops by 1 (not below 3), or a Reach above 0 drops by 1 (not below 0). Repeatable. |
| **Dirty Trick** (Core p. 195) | −4 | No damage; the target takes a penalty on their next action. Ammo shots improve it. |
| **Disarm** (R&G p. 111), unarmed, martial arts | −4 | Unarmed attack. If it hits and your Strength + net hits exceeds the target's Physical limit, you take their weapon (Ready Weapon to use it). If it hits but does not exceed it, they are at −(net hits) with that weapon in their next Action Phase. If it misses, they get +2 dice to attack you with it this Action Phase. |
| **Entanglement** (R&G p. 111), whip-like exotic melee weapons, martial arts | −4 | Instead of damage, net hits lower the target's Agility for that Action Phase, and they cannot move farther from you than your weapon's reach. At Agility 0 they can only try to break free. Breaking free: Escape Artist + Agility [Physical], Complex Action, threshold = the net hits used. Weapons: chain whip, whip, manrike, kusarigama, rope dart, lariat. |
| **Feint** (R&G p. 111–112), close combat, martial arts | −4 | No damage. If it succeeds, the opponent's Defense Test against your real attack in your next Action Phase is reduced by the feint's net hits. Only your latest feint counts. |
| **Knock Down** (R&G p. 112), close combat | −4 | No damage; the target falls prone. |
| **Pin** (R&G p. 112), archery or thrown weapons, martial arts | −4 | If the DV exceeds the armour of the target's clothing (not augmentations), they are pinned to a wall or the floor: −2 on Defense Tests. Free yourself: Body + Strength [Physical] (net hits) as a Simple Action, or rip free as a Free Action taking 1 unresisted box per net hit of the pin; both in one Action Phase if you like. A failed Simple Action adds the shortfall to the boxes you take ripping free. |
| **Reversal** (R&G p. 112), unarmed, martial arts | −4 | As the Reversal interrupt, as an attack in your own Action Phase. |
| **Shake Up** (Core p. 196) | −4 | Normal damage and the target loses Initiative score. |
| **Splitting Damage** (Core p. 196) | −4 | Split the damage evenly between the Stun and Physical monitors. |
| **Trick Shot** (Core p. 196) | −4 | Net hits add to your Intimidation pool against the target. |
| **Specific Target** (R&G p. 112) | by location | A hit on a chosen body part; see below. |

### Specific target: location, location, location (R&G p. 112–115)

How it works:

1. The location's modifier replaces the −4.
2. After the Attack Test and before damage resistance, the attacker spends net hits: the first net hit is the hit itself; **each further net hit buys one listed effect** of that location. With this called shot, net hits do **not** add DV.
3. The location's **DV limit** caps the damage the hit can do (after resistance, the damage cannot exceed it).
4. If the target takes no damage after resisting, no effect applies.
5. Effects from different locations add, but the same effect does not stack (a second Stunned does nothing new). Repeated hits on one location can extend durations.

| Location | Modifier | DV limit | Effects |
|---|---|---|---|
| Ankle | −8 | 1 | Slowed, Winded |
| Ear | −10 | 1 | Deafened, Stunned (BW 2, −10) |
| Eye | −10 | 1 | Blinded, Stunned (BW 3, −10) |
| Foot | −8 | 1 | Stunned (BW 3, −5), Slowed, Winded |
| Forearm | −6 | 2 | Broken Grip, Weak Side (−1) |
| Genitals | −10 | 4 | Stunned (BW 4, −10), Nauseous, Buckled |
| Gut | −6 | 8 | Stunned (BW 2, −5), Nauseous, Slow Death |
| Hand | −8 | 1 | Stunned (BW 2, −5), Broken Grip, Weak Side (−1) |
| Hip | −6 | 3 | Knockdown, Slowed |
| Jaw | −8 | 2 | Stunned (BW 2, −5), Unable to Speak |
| Knee | −8 | 1 | Stunned (Composure 2, −10), Knockdown, Slowed, Winded |
| Neck | −8 | 10 | Stunned (BW 3, −10), Bleedout |
| Shin | −6 | 2 | Knockdown, Slowed, Winded |
| Shoulder/upper arm | −6 | 3 | Stunned (BW 1, −5), One-Armed Bandit, Weak Side (−2) |
| Sternum | −10 | 10 | Stunned (BW 3, −10), Fatigued, Winded |
| Thigh | −6 | 3 | Slowed, Winded |

"BW 3, −10" means the target resists with Body + Willpower (3) or loses 10 from its Initiative score.

The effects:

- **Stunned**: the named resistance test; on failure the target loses the named Initiative score (5 or 10).
- **Slowed**: Walk and Run rates halved; no sprinting.
- **Winded**: no Complex Actions for Combat Turns equal to the attack's original DV.
- **Deafened**: one ear −2 on hearing actions; both ears −4 on all actions and no hearing Perception, for Combat Turns equal to the original DV. Once both ears are out, further ear hits do only 1 DV and no effect. Same pattern for eyes:
- **Blinded**: one eye −4 on sight actions; both eyes −8 on all actions and no sight Perception, for Combat Turns equal to the original DV.
- **Broken Grip**: drops what is in that hand and cannot hold anything in it for Combat Turns equal to the DV; −1 per hurt hand or arm on subduing and clinching.
- **Weak Side**: the listed penalty on melee Defense Tests while Broken Grip (or the arm) lasts.
- **One-Armed Bandit**: the arm does nothing for Combat Turns equal to the DV, and −6 on actions with it until healed.
- **Knockdown**: Strength + Agility (DV + 3) or fall prone (may try to stand next Action Phase).
- **Nauseous**: Body + Willpower (4); each hit short of 4 is a Combat Turn of vomiting at −4 on all actions.
- **Buckled**: Body (DV) test or fall and stay down for (DV − hits) Combat Turns.
- **Unable to Speak**: no intelligible speech for 1 hour × DV.
- **Fatigued**: a second damage resistance test with Body alone against Stun equal to half the original DV.
- **Bleedout**: 1 unresisted Physical box for every action that is not First Aid, until a First Aid + Logic [Mental] (4) test succeeds or a Heal spell removes at least 1 box.
- **Slow Death** (Physical damage from a piercing weapon only): internal bleeding, 2 unresisted Stun boxes every minute, until a Medicine + Logic [Mental] (16, 1 minute) or First Aid + Logic [Mental] (16, 1 minute) extended test succeeds, or a Heal spell removes at least 1 box.

**Healing these hits** (R&G p. 143): eye and ear wounds raise the threshold of any healing test (First Aid, Medicine, Heal) by 1. Once the healer has removed as many boxes as the location's DV limit, the effect of that hit is over, whatever other damage remains.

### Vehicle called shots (R&G p. 115)

Effects apply only if the vehicle takes damage after its Damage Resistance Test.

| Location | Modifier | DV limit | Effect |
|---|---|---|---|
| Engine block | −4 | none | vehicle disabled |
| Fuel tank / battery | −6 | none | vehicle disabled; fuel or battery leaks |
| Axle | −6 | 6 | Speed drops to 1 |
| Antenna | −8 | 2 | no communications or wireless |
| Door lock | −6 | 0 | that door cannot be opened |
| Window motor | −4 | 0 | that window cannot be opened |

### Ammo Whammy: called shots by ammunition (R&G p. 115–118)

A shot that only works with the named ammunition. Penalty, DV limit, effect, ammunition:

| Shot | Penalty | DV limit | Effect | Ammo |
|---|---|---|---|---|
| Bellringer | −8 | 4 | Stunned (−10 Initiative) | gel |
| Bulls-Eye Double-Tap/Burst | −4 | none | later rounds follow the first: AP = base AP × rounds in the burst (at most ×3) | APDS |
| Down the Gullet | −8 | 2 | capsule round in the mouth: toxin Power +2, stronger secondary effects | capsule |
| Extreme Intimidation! | −4 | 0 | anyone hit makes Composure (net hits) or loses 10 Initiative | assault cannon |
| Finger Popper | −4 | 2 | enhanced Blast out of Hand: base weapon damage resisted with Body, at most 2; the weapon flies 1 m farther | explosive, gel, gyrojet plus, hollow point |
| Flame On! | −6 | 1 | ignites flammable material | tracer |
| Flash Blind | −6 | 2 | Blinded: −8 on the next Action Phase, no sight Perception for 10 Combat Turns (30 seconds) | flare |
| Here's Muck in Your Eye! | −4 | 0 | enhanced Dirty Trick: −5 on the next action | explosive, frangible, gyrojet plus, hollow point |
| Hit 'em Where It Counts | −6 | 1 | toxin Power +2 and its Speed one step faster | injection dart |
| Light 'em Up | −10 | 1 | ignites flammable material | flare, gyrojet |
| More Muck, Better Duck! | −4 | 0 | enhanced Dirty Trick: −6 on the next action | EX-explosive |
| Nasty Finger Prick | −4 | 2 | enhanced Blast out of Hand, damage at most 2 | flechette |
| On Pins and Needles | −4 | 0 | rough terrain: one shot per square metre; half movement through it; barefoot targets resist 3P with Body | flechette |
| Ricochet Shot | −6 | none | bounce off something with Armor above 6 to hit another target; visibility and other modifiers still apply; the target makes Composure (2) or takes −1 for being shaken | Hi-C, gyrojet |
| Shake, Rattle, and BOOM! | −4 | 0 | enhanced Shake Up: −8 Initiative | EX-explosive |
| Shake, Rattle, and Pop! | −4 | 0 | enhanced Shake Up: −6 Initiative | explosive, gyrojet plus |
| Shredded Flesh | −4 | 10 | Bleedout (as above) | flechette |
| Spinner | −4 | 2 | Dirty Trick: −4 in the next Action Phase | gel, gyrojet |
| Tag! | −4 | 0 | no damage; the round lodges in the armour (a tracker) | tracker, gyrojet tracker |
| That Hit the Spot! | varies | varies | location effect: eye Blinded, ear Deafened, arm or hand drops the item, leg or foot Agility (2) or fall | taser dart, stick-n-shock, AV, gyrojet taser |
| Through and Through … and Into | −(front target's Armor + half Body) | 1 front, none rear | shoot through one target into one behind; the rear target takes the damage −1 DV (no reduction if the front target is missed); both defend | APDS, gauss |
| Troll Finger Popper | −4 | 3 | enhanced Blast out of Hand, damage at most 3; the weapon flies 2 m farther | EX-explosive |
| Up the Ante | varies | varies | doubles the DV limit of a specific-location shot | assault cannon, AV, AV assault cannon |
| Warning Shot | −6 | 1 | Composure (4) or the target's attitude shifts toward the shooter | injection dart |

## Small unit tactics and combat maneuvers (R&G p. 98–102)

A team that trains together can earn bonuses for a Combat Turn. All maneuvers are at your discretion.

**The skill.** Small Unit Tactics is a knowledge skill (Intuition; may be defaulted; no group; specialisations by terrain: arctic, desert, forest, jungle, mountain, urban) (R&G p. 99). It also recognises an enemy's maneuver.

**The procedure** (R&G p. 98–99):

1. The team names a leader. Ordering the maneuver is a Free Action (spoken). If the team does not know the maneuver, the leader first spends a Complex Action explaining it.
2. The leader rolls Small Unit Tactics + Intuition (a Free Action); members with the skill help as a teamwork test, others default on Intuition − 1. The leader may use Leadership to direct one member (Core p. 142). Normal limits apply.
3. Count the leader's hits against the maneuver's required successes. You may add or take away dice for how well the team set it up.
4. Success: the bonus lasts the whole Combat Turn. Everyone in the maneuver acts together in an Initiative Pass (at the same moment). Next turn needs a new test.
5. Failure: every member is out of position and takes a penalty equal to the bonus on Defense Tests for that Initiative Pass. A member who glitches on a successful maneuver alone is out of position. A critical glitch by anyone ruins it, and the penalty lasts to the end of the Combat Turn.
6. Counters: act first and take out key members, or, when both teams go on the same Initiative score, an opposed Small Unit Tactics test; the winner completes its maneuver first and spoils the other.

| Maneuver | Successes | What the team does | Bonus |
|---|---|---|---|
| Bounding Overwatch | 4 | leapfrog: some fire from cover while others move | +2 on all Defense Tests |
| Counter Peal | 5 | fighting retreat in a slanted line, the nearest member falling back each time under the others' suppressive fire; everyone must be able to attack at range | if the suppression works: movers +3 on defensive actions, enemies −3 on offensive actions |
| Crossfire | 6 | two groups take positions that hit one target from two sides; the leader first picks the spots (solo Small Unit Tactics + Intuition, Simple Action), then the normal maneuver test | attackers +3 |
| Diamond Formation | 4 | four (or more) in a diamond with all-round view; not in narrow places | +1 against surprise and ambush, +2 on the Initiative roll |
| Dog Pile | varies | a swarm on one target, going for the limbs first | +1 attack per full 3 of the leader's hits |
| Dynamic Entry (standard) | 4 | stack up, breach, enter in pairs, fan out along the walls | +3 attack if unseen before the breach; +1 if the defenders knew |
| Dynamic Entry ("chuck and charge") | 4 | as above, a grenade goes in first (normal throw) | as above, plus the grenade |
| Fire Shield | see text | walk artillery, grenades or area spells forward and advance behind it; the firer makes the attack with the others' teamwork. A glitch means a scatter roll to see how close it lands to the team; a critical glitch drops it on them | friends under the shield +4, all enemy actions −2 |
| Marching Fire | 6 | advance in the open firing suppressive fire, then charge | +4 on attacks with semi-auto, burst or full-auto firearms |
| Slicing the Pie | varies | look around a corner or into a room from cover in small arcs, before combat | a defensive bonus for the searcher only, equal to the successes; kept turn to turn while they stay still and the enemy stays put; no successes: nothing; glitch −2 defence; critical glitch: spotted and rushed |
| Traveling Overwatch | 2 | one or two members trail and keep watch while the team moves fast; the leader is the overwatcher | +1 on all Perception Tests; +2 on the overwatcher's Initiative roll if a fight starts |

**PI-Tac** (R&G p. 104–105): a personal integrated tactical network that links a team's commlinks, decks and consoles (it is wireless, so a hacker can attack it). It holds up to Device Rating × 1.5 members, drones included, and shares GPS positions, image and audio feeds, a team biomonitor and weapon status.

| Level | Example | DR | Avail | Cost | Adds |
|---|---|---|---|---|---|
| I (civilian) | Renraku Taka | 4 | 18F | 517,500¥ | +1 on all Perception Tests |
| II (security) | Novatech Tactician | 5 | 18F | 824,000¥ | +2 Perception and +1 Sneaking; half the DR boosts the host device's Firewall or Data Processing; trauma module (one dose of a drug, auto-injected on set conditions); leader runs maneuvers as a Simple Action and may give 5 points of Initiative score to one member; Combat Mode +1 to one combat skill (Armed Combat, Automatics, Longarms, Pistols, Unarmed), switched as a Simple Action |
| III (military; illegal elsewhere) | ComPac-Esprit General | 6 | 24F | 1,234,000¥ | +3 Perception, +2 Sneaking and Tracking; the full DR boosts both Firewall and Data Processing; leader gives 10 Initiative points to one member or 5 each to two; Combat Mode +2; the leader (or a named member) counts as having 3 marks on linked vehicles and drones and can give them simple orders if the rigger is down |

(R&G p. 105 prints each level's model line under its own heading; the costs above are read that way.)

## Martial arts (R&G p. 128–141)

### Learning (R&G p. 128)

- A **style** costs 7 Karma and comes with one of its techniques. Each further **technique** of a style you know costs 5 Karma.
- At character creation: one style only, up to 5 techniques in it, for 27 Karma in all (7 + 4 × 5).
- After creation: a new style takes 1 month of training (7 Karma, instructor about 2,500¥, includes its first technique); a new technique takes 2 weeks (5 Karma, about 1,500¥).
- Each style lists six techniques; you may only buy those. A technique can also be bought without its style through the One Trick Pony quality (one technique).
- A style may be taken as a specialisation of a fitting combat skill for the usual 7 Karma: +2 dice when using that style's techniques. The GM rules which skill fits (Chakram Fighting can specialise exotic melee or exotic ranged; Gun Kata can specialise firearms or clubs) (R&G p. 135).
- Stacking: buying the same technique in two styles never gives more than +2 dice or more than −2 to a modifier.
- **A technique that is a called shot** (R&G p. 135): if the called shot is open to everyone, the technique reduces its penalty by 1; if the called shot itself needs martial arts training, the technique is what lets you use it, with no reduction.

### Interactions (R&G p. 136–141)

- **Cyberlimbs**: use the individual limb's Strength for holds made with it.
- **Hand razors, spurs and other cyber blades**: you do not get the cyber-weapon specialisation bonus when throwing, grappling, subduing or disarming. Instead of lowering Accuracy, a Break Weapon called shot on a cyber weapon lowers its AP by 1; broken twice, it no longer retracts. Repair needs a cyber specialist (a tenth of the ware's price) and Cybertechnology + Logic [Mental] (10, 1 hour).
- **Skillwires** give the skill, never techniques: the style must be learned.
- **Touch spells in a hold**: a magician holding or held by the target of a touch spell skips the touch roll; the target only resists the spell. Martial arts through telekinetic spells (Magic Fingers) get no Reach or Superior Position benefits; you may add modifiers for finesse.
- **Adept powers that overlap a technique** (Light Body / Rolling Clouds, Light Body / Leaping Mantis, Wall Running / Monkey Climb): the power's rules apply instead; with the power turned off the technique works.
- **Shock weapons** (shock glove, stun baton …): choose either normal damage with technique bonuses, or the electricity damage with no net hits and no technique bonuses. In a grapple or clinch you may shock the opponent as a Free Action if the weapon touches them (Simple Action if not); they defend at −3 and a tie goes to you.
- **Multiple attacks** cannot be split with a technique that is its own action (Counterstrike, Iaijutsu, Flying Kick, Throw Person); other techniques still modify the pool or damage.
- **Spirits**: anatomy-based techniques (Dim Mak, knockdowns, chokes) may do nothing to a materialised spirit, and Immunity still applies.

### The techniques (R&G p. 135–141)

Techniques that are simply an action or interrupt described above (the technique is what lets you use it): Ballestra, Clinch, Counterstrike, Finishing Move, Flying Kick, Full Offense, Half Sword, Haymaker, Herding, Iaijutsu, Kip-Up, Pouncing Dragon, Riposte, Sacrifice Throw, Shadow Block, Throw Person.

| Technique | Effect |
|---|---|
| Barbed Hooks (close combat) | +1 die on Intercept |
| Bending of the Reed | +1 die on Defense Tests when using the Dodge interrupt |
| Broken Fang | −1 penalty for Called Shot (Break Weapon) |
| Called Shot (Break Weapon / Disarm / Entanglement / Feint / Pin) | lets you use that called shot |
| Chin Na | +2 Physical limit for subduing |
| Close Quarter Defense Against Firearms | +1 die on defence against ranged attacks while in close combat |
| Close Quarter Firearms (bought per skill: a firearm skill, Archery or Throwing Weapons) | the "attacker in melee" modifier on your ranged attacks is reduced by 1 |
| Constrictor's Crush | +1 DV when you damage someone you are subduing |
| Crushing Jaws | subduing may deal Physical damage equal to your Strength; once per Combat Turn |
| Defiant Dance | −1 on Called Shot (Reversal), or −1 threshold for the Reversal interrupt (your choice each time) |
| Dim Mak | −1 on a specific-location called shot at an arm or leg |
| Grasping Vines | −1 on Called Shot (Entanglement), exotic weapons only |
| Hammerfist | −1 on Called Shot (Blast out of Hand) |
| Imposing Stone | +2 DV only to decide whether an intercepted opponent is stopped (not to the damage dealt) |
| Jiao Di | +1 DV on a charge, or −1 on Called Shot (Knock Down), as the style lists; buy again for the other |
| Karmic Response | when held, use a Reversal (called shot or interrupt) where you would Escape |
| Kick Attack | +1 Reach on basic unarmed attacks (never more than +1 from several purchases) |
| Knucklebreaker | with Called Shot (Disarm) or (Blast out of Hand) (chosen when bought; buy again for the other), also deal normal melee damage as Stun |
| Leaping Mantis | horizontal jump range Agility × 2 m instead of × 1.5; you land prone |
| Monkey Climb | climb walls up to 5 m without gear at the assisted rate of 1 m per hit |
| Multiple Opponent Combat | when splitting a melee pool over different opponents: +1 die to the total pool against 2–3 opponents, +2 against 4 or more |
| Multiple Opponent Defense | in melee against several attackers: Friends in Melee bonus for them −1, or the "defended against previous attacks" penalty starts one attack later, as the style lists |
| Oaken Stance | +1 die on melee defence against Called Shot (Knock Down), or against a charge you meet with a delayed action, as the style lists |
| Opposing Force | +1 die to Block, or to Parry, as the style lists |
| Randori | −1 on Called Shot (Dirty Trick), or Vitals, or a specific-location shot at the eye, as the style lists |
| Releasing Talons | −1 on Called Shot (Disarm) |
| Rolling Clouds | −1 DV from falling (also jumps and throws) |
| Rooted Tree | +1 Physical limit when resisting Push, Shove or Sacrifice Move |
| Silken Storm | −1 on Called Shot (Splitting Damage) |
| Soaring Shackles | −1 on Called Shot (Pin) |
| Stagger | −1 on Called Shot (Shake Up), or on a specific-location shot at eye, ear or sternum |
| Sweep (close combat) | when you knock someone down, also deal normal melee damage, always Stun |
| Thunder Strike | −1 on Called Shot (Harder Knock) |
| Ti Khao | +1 DV on damage you deal while in a clinch |
| Tricking | −1 on Called Shot (Trick Shot) |
| Two-Headed Snake | −1 on Called Shot (Feint), close combat |
| Two-Weapon Style Attack (clubs or blades, Reach 0–1 each) | both weapons attack as one: the lower Reach, +1 Accuracy and +1 DV on the longer weapon; both hands needed |
| Two-Weapon Style Defense (clubs or blades) | +2 dice on Full Defense against close combat; both hands needed |
| Yielding Force | +1 die to Riposte, to Counterstrike, or to throws (Throw Person and Sacrifice Throw), as the style lists |

**Open to any martial artist** (R&G p. 140–141), whatever the style:

- **Neijia** (Complex Action): attack a materialised spirit by will. First succeed at a touch attack (a grapple, a clinch, or being engulfed also counts). Then Willpower vs. the spirit's Willpower; on success the spirit resists Stun equal to your Charisma + net hits (not usable against wards or barriers). Afterwards you resist Stun equal to the spirit's hits (not net hits): a magician as drain with the tradition's pair, anyone else with Willpower + Charisma.
- **Strike the Darkness**: the blind-fighting penalty is reduced by 1.

### The styles (R&G p. 128–135)

Each style lists six techniques (sometimes naming the variant it teaches); the lists are on the pages. Without the book, let the player build a style from six fitting techniques above and agree it with you; the book's list wins when you have it.

- p. 128: 52 Blocks, Aikido, Arnis de Mano, Bartitsu. p. 129: Boxing (Brawler, Classic, Swarmer), Capoeira, Carromeleg (elves only), Chakram Fighting. p. 130: Drunken Boxing, Fiore dei Liberi (two swords), Firefight (Ares gunfighting), Gun Kata, Jeet Kune Do, Jogo du Pau (staff).
- p. 131: Jujitsu, Karate, Kenjutsu. p. 132: Knight Errant Tactical, Krav Maga, Kunst des Fechtens (longsword), Kyujutsu (archery), La Verdadera Destreza (rapier), Lone Star Tactical.
- p. 133–135: Muay Thai, Ninjutsu, Okichitaw, Parkour, Pentjak-Silat, Quarterstaff Fighting, Sangre y Acero (cyber blades), Tae Kwon Do, The Cowboy Way, Turkish Archery, Whip Fighting, Wildcat, Wrestling (Sport, Sumo, Professional, MMA), Wudang Sword.

## New qualities (R&G p. 127)

| Quality | Karma | Effect |
|---|---|---|
| Acrobatic Defender | 4 | Full Defense adds Gymnastics instead of Willpower; the Physical limit then applies to the Defense Test |
| Agile Defender | 3 | Full Defense adds Agility instead of Willpower |
| Brand Loyalty | 3 | Manufacturer level: +1 die with all gear of one maker, −1 with other makers' gear. Product level: +1 with one model, −1 with all other items of that type |
| One Trick Pony | 7 | one martial arts technique without learning its style |
| Perceptive Defender | 4 | Full Defense adds Perception instead of Willpower; the Mental limit then applies |
| Sharpshooter | 4 | called-shot penalties 2 lower; every other ranged attack −1 |
| Too Pretty to Hit | 3 | Full Defense adds Charisma instead of Willpower |
| Combat Junkie (negative) | +7 | in a stressful situation, Composure (4) to hold back from violence; when a plan meets a surprise, Intuition + Logic (4) to stop and think, or the first answer is a fight. The player may simply give in |

Run Faster and Street Grimoire add many more qualities: see `options-runfaster.md` and `options-grimoire.md`.

## Demolitions (R&G p. 171–197)

This replaces the core's short explosives rules (Core p. 436, `gear.md`) when switched on. All explosive damage is Physical and never turns into Stun, whatever the armour (R&G p. 187).

### Law and sources (R&G p. 172–177)

- Possession of illegal explosives, by the explosive's rating (a typical jurisdiction): rating 1–5: 5 years and 50,000¥; 6–10: 15 years and 100,000¥; 11–20: 25 years and 250,000¥; above 20: 50 years and 500,000¥. Bombing that destroys property usually means life; deaths, worse (R&G p. 172).
- **Commercial explosives** are what the core catalogue lists: reliable, but bought on the black market they are usually stolen; large amounts are always Hot (see Gear qualities).
- **Homemade explosives** from the black market: Availability −3 and half price (unless sold as commercial, which keeps the full price). You secretly change the effective rating by −15 to +15 (you decide how good the batch is). If that brings it to 0 or less, it will not go off, and nothing else can modify it (R&G p. 177).

### The damage of a charge (R&G p. 176–177)

1. **Effective rating** = the explosive's rating, then modifiers: shaping (one Demolitions + Logic [Mental] test for the whole batch; every hit moves the effective rating 1 up or down); homemade variance (secret).
2. **Base DV** = effective rating × the square root of the kilograms used, rounded down (R&G p. 176 has a lookup table). 1 kg of rating 9 is 9P; 4 kg is 18P; 10 kg of rating 10 is 31P.
3. **Placement**: placed directly on the object to destroy: DV × 2, and the object's Armor is halved for this attack. Tamped (sandbags, a heavy plate, a drilled hole, a linear cutting charge): DV × 4 instead, also halving Armor. Anything else near the blast: AP −2.
4. **Blast**: a circular blast loses 2 DV per metre; a shaped (directional) blast loses 1 per metre.
5. **Extras**: a house or apartment gas leak +20P; burning fuel +20P (R&G p. 177).

Tamping material needs a Structure (or a spell's Force) of at least half the Structure of what is blown (R&G p. 181).

### Barriers, vehicles and buildings (R&G p. 179)

To blow a 1-metre hole through a barrier (or cut through it), the blast must reach this DV:

| Material | DV for a 1 m hole | Armor | Structure |
| --- | --- | --- | --- |
| Fragile | 2 | 2 | 1 |
| Cheap | 3 | 4 | 2 |
| Average | 6 | 6 | 4 |
| Heavy | 9 | 8 | 6 |
| Reinforced | 13 | 12 | 8 |
| Structural | 16 | 16 | 10 |
| Heavy structural | 20 | 20 | 12 |
| Armored / reinforced | 23 | 24 | 14 |
| Hardened | 28+ | 32+ | 16+ |

The barrier resists with Structure + Armor; buy hits for it (Core p. 45) rather than rolling. A bigger hole scales the DV (a 1.5 m hole needs 1.5 times as much).

**Working out the DV for any barrier or hole** (R&G p. 177; the table above is this, for a 1 m hole and a charge not placed on it):

1. Scale the material's Structure and Armor by the size of the hole (× 0.25 for 25 cm, × 1.25 for 1.25 m).
2. If the charge is placed directly on it, halve that Armor.
3. Add Structure and Armor.
4. Buy hits on that total: one hit per 4 dice, rounded down.
5. Structure + those hits is the DV that goes clean through. A smaller DV makes a partial breach that does not go all the way through.

Example: Average material (Structure 4, Armor 6), 1 m, not placed: 4 + 6 = 10, 2 bought hits, DV 6.

Average vehicles are destroyed by: bike 9, car 14, boat 18, limousine 22, truck or van 26 (more for armoured custom jobs).

Whole structures (a minimum DV to bring them down): apartment 75P, medium house 100P, small retail store 128P, warehouse 160P, small office building under 5 storeys 200P, tunnel or overpass 175P; bigger buildings run from about 200P to 960P and more (R&G p. 179; the larger entries of that table are hard to read in the source, so work them out by the structural-point method below).

### Bringing down a building (R&G p. 180–184)

1. **Estimate**: Demolitions + Logic [Mental] (6), or (4) with blueprints and specs. Failure: the estimate is off by 20P; a glitch, by 40P; a critical glitch, by 60P (you choose high or low, secretly).
2. **Work out the threshold** (if you want more than the table): charges go on the ground floor or basement and on every fifth floor; on each such level, 4 or 8 structural points (multiples of 4); each point needs the DV for a 1 m hole in its material (most are structural, Structure 10 Armor 16, so 16P; hardened ones heavy structural, 20P). Threshold = DV per point × points per level × levels. A 20-storey building on heavy structural columns with 4 points per level: 20 × 4 × 5 = 400P. Tamping may let you use fewer points (never fewer than 4 in all).
3. **Small buildings** (under 5 storeys) need no implosion: enough explosive at one key support (250P or less) does it.
4. **Make the charges** (see Building charges) and, if wanted, shape them for a higher effective rating.
5. **Plant them**: getting explosives past chemsniffers (hermetic cases, hacking, another way in), then Demolitions + Logic [Mental] (6), or (4) with blueprints, for each structural point: a failure puts that charge in the wrong place, and it is not doubled. Helpers may join as a teamwork test; helpers without Demolitions use Perception at −2.
6. **Detonate**: add up the DV per level (each charge's DV × 2 when properly placed) and over all levels; ignore AP and do not roll the building's resistance. If the total meets the threshold, the building comes down as planned. More than 50P over the threshold: collateral damage to neighbours and the street. Less than half the threshold: it stands and can be repaired. In between: it is unsound and may fall later, badly.

Cheap detonators may fail (see Detonators), taking a charge out of the sum.

### Car bombs and vehicles (R&G p. 185–189)

- **Against the car** (R&G p. 185–186): the car counts as one charge. It rolls Body + Armor against the blast; what reaches the surroundings is base DV − Body − current Armor − the vehicle's hits, +20P if it was destroyed and ran on fuel; that then falls off at −2 per metre. A rigger can weaken the chassis first: Automotive Mechanic + Logic [Mental], each hit −1 Armor (minimum 1) and −1 to the destruction threshold.
- **Against the people inside** (R&G p. 187–188): a shaped charge in the cabin. A seat in the way absorbs 1 box; everyone in a 60-degree arc takes the rest in full, others as a circular blast. Resolve the people first; the vehicle then resists what remains minus all their hits, Armor at AP −2. Tamped in a door panel: × 4.
- **Burning**: damaged but not destroyed, the vehicle burns for 1 box a turn; a fuel vehicle whose monitor fills explodes, 20P to anyone inside.
- **Triggers**: dumb bombs use ignition (electrical) or seat pressure (push); smart bombs use an optical detonator and are always complex.
- **Stopping a vehicle** (R&G p. 189): a breaching charge on an axle (most are heavy material, Structure 6 Armor 8; armoured ones reinforced, Structure 8 Armor 12); 5P over what destroys it flips the vehicle on its side, 10P onto its roof. Planting: Demolitions + Logic [Mental] (3); a glitch hits the fuel tank (+20P).
- **Drones** (R&G p. 189–190): −3 to plant charges without articulated arms; small and medium drones can carry up to Body ÷ 2 kg inside (round up), large ones Body kg.
- **Framing another bomber** (R&G p. 189): with his forensic signature, Forgery + Logic [Mental] while building, at double thresholds.

### Building charges (R&G p. 178)

A **charge** is any explosive meant to go off at once, one device or several wired or timed together.

- **Simple**: one detonator (not optical), one power supply, no anti-removal tricks, at most 5 kg per device, not tamped.
- **Average**: up to three detonators (not optical), up to four anti-removal modifications, up to 10 kg per device; caps and cord or fuse wired into one circuit; may be tamped.
- **Complex**: may use one optical detonator (plus others), up to twelve anti-removal modifications, any size; every device over 10 kg is complex; may be tamped.

Building is a Demolitions + Logic [Mental] extended test:

| | Simple | Average | Complex |
|---|---|---|---|
| Several charges: threshold = number of charges; each hit is one charge done | 30 minutes | 1 hour | 1 day |
| One device | 6, 10 minutes | 12, 1 hour | 18, 1 day |

A glitch may leave one charge that will not fire with the others; a critical glitch sets something off.

### Breaching and cutting (R&G p. 191–192)

- **Breaching** a barrier thinner or thicker than 1 m: scale its Structure and Armor by thickness (20 cm = × 0.2; round up). A breaching charge sits on the surface, so its DV doubles and the scaled Armor is halved (round up). To breach only partly (blow a lock but spare a safe's contents) aim at a lower fraction. A Demolitions test may lower the effective rating for a precise small charge.
- **Cutting charges** (linear cutting charge, det cord, foam; Core p. 436): one device. Planting: Demolitions + Logic [Mental] (twice the kilograms, or twice the metres of cord; 5 minutes) extended test. A frame charge prepared in advance is fixed with a Complex Action, but is big and obvious. For a cylinder, use its diameter as the thickness.

### Cooking explosives (R&G p. 192–193)

- Needs a demolitions shop (a kit is not enough) and the right chemicals, bought separately. A chemistry shop works at −2 dice. A facility lowers thresholds by 4. In a moving vehicle, glitches come one 1 sooner.
- Demolitions + Logic [Mental] (30 minutes) extended test; thresholds with a shop: ammonium nitrate 12; ANFO, commercial, dynamite, gunpowder, nitroglycerin, plastic, TNT 16; foam and liquid 20 (with a facility, 4 less each).
- Every roll with no hits changes the rating by ±1 (you choose, secretly); a glitch by ±5; total change at most ±15. A critical glitch sets the batch off: DV = its current rating, circular, AP −2; a shop is destroyed (and perhaps its vehicle); a facility survives but costs up to half its 25,000¥ price to fix.

### Explosives, detonators and accessories (R&G p. 190, 193–197)

- **Explosives** (rating per kg; costs and Availability R&G p. 190, 193): ammonium nitrate 4 (needs a sealed container; useless wet), ANFO 6 (needs a primer), commercial 5, dynamite (0.25 kg sticks), gunpowder (needs a container), foam, plastic, liquid (1 litre ≈ 1 kg) and linear cutting charge (1 m = 1 kg, always tamped) up to rating 25, nitroglycerin (1 litre = 1 kg at 6; any glitch while handling or driving with it sets it off), TNT. Detonating cord: 3P (low) or 6P (high) per metre.
- **Detonators**: rating 1 fails on 1–2 on a D6, rating 2 on a 1, rating 3 never. Types: blasting cap (exploder or fuse), electrical (needs a strong current; used for ignition traps), optical (camera or biometric reader, Device Rating (1) to spot the target, always complex), pull (tripwire; release type fires if cut; Demolitions + Logic [Mental] (5) to disarm), push (weight on or off), radio (rating 1–3; changes Noise +2/+1/−1), timer (rating 1–3; drifts 2 min/1 min/none). A commlink can be made into a radio or timer detonator with Hardware and Demolitions tests (R&G p. 194–195).
- **Anti-removal tricks** (R&G p. 196): each gives the bomb 1 die, at most 12. Disarm with Demolitions + Logic opposed by those dice (more hits for the bomb: it goes off), or one trick at a time, each won test removing one die.
- **Accessories**: atomizer (sprays 1 litre of liquid explosive per Complex Action into 1 m³; same DV through the cloud), exploder (fires up to rating × 4 detonators at once), hermetic briefcase (its rating off chemsniffer dice), safety fuse (1 cm a second).
- **Chemsniffers** (R&G p. 197): +1 die per kg of non-plastic explosive, +1 per 2 kg of plastic.

### Background count from explosions (R&G p. 177–178)

Big blasts scar the manasphere. Background count is a Street Grimoire rule (`options-grimoire.md`); the core only names it under the Home Ground quality (Core p. 74). Without Street Grimoire, treat the count as a dice penalty on all magic in the area.

- From 35P the blast leaves background count 1; +1 for every full 20P above 35P (55P: 2; 75P: 3). Normal explosives never go above 3.
- It spreads from the blast point to a radius equal to the base DV in metres, always circular.
- With no metahuman deaths it is temporary and drops by 1 per hour; with deaths it is permanent.
- Exotic payloads (chemical, biological, radioactive, FAB) can push it to 4 from 95P and higher by 20P steps, and from 4 on it is always permanent.
- An existing count is only raised if the blast's count is higher; a temporary rise falls back to the old level.

## Gear qualities (R&G p. 197)

Secret flaws you may give a piece of gear bought on the black market. Use them only to cause a real problem, and reward survival.

- **Counterfeit, functional**: works, but at a lower rating: Device Rating or Accuracy up to 5 lower (minimum 1); armour up to 5 lower; explosives 5 rating lower or half the kilograms (modelling clay). Tends to break. If it complicates the run, its owner gets +1 Karma at the end of the run.
- **Counterfeit, non-functional**: does nothing (a gun without a working firing pin, burnt-out ware, fake explosives). +2 Karma at the end of the session for a runner who survives the trouble.
- **Defective**: new or not, it fails at a bad moment (often the power supply). +1 Karma if it fails during a run and the runner survives.
- **Hot**: sold at half price or less because it is stolen: guns traceable by ballistics, serial numbers or live RFID tags. Stolen delta-grade ware, vehicles and explosives are always Hot. Cheap items under 1,000¥ are not Hot unless bought in bulk.

## Repairs (R&G p. 143)

- **Broken melee weapons**: extended test, 1-hour interval. Lost Accuracy: threshold 12; lost AP: 18; lost Reach: 24. Materials (doing it yourself): 10% of the price per box of damage, 50% per point of Reach, 25% per point of AP, 15% per point of Accuracy.
- **Hired labour**: skill rating × hours × 10¥ plus materials for weapons and vehicles; skill rating × hours × 5¥ for everyday gear. A garage works about 4 hours a day on one car (8 for good money).
- **Everyday gear**: threshold about Device Rating × 3; materials 10% of the price per box.
- **Vehicle parts after a called shot**: antenna threshold 4, 20¥; axle 18, 2,000¥; door lock 12, 800¥; engine block 24, 25% of the vehicle's price; fuel tank or battery 18, 1,200¥; window motor 12, 800¥; window 12, 300¥.

## Tools of the trade (R&G p. 102–104)

| Item | Stats | Notes |
|---|---|---|
| Paint grenade | blast −2/m, Avail 8R, 100¥ | covers everyone in the blast with paint (beats invisibility); radioactive tracer dye +50¥ |
| Telescoping mirror on a stick | Avail 10, 35¥ | looking round corners with no wireless |
| Grenade-cam | Capacity 1–5, Avail 16R, Capacity × 1,500¥ | thrown sensor ball, survives a 20 m fall |
| Periscope cam | Capacity 1–3, Avail 10R, Capacity × 600¥ | hand-held sensor for corners and walls |
| Battering ram, standard | Acc 4, DV (STR + 2)P, AP −1, Avail 10R, 2,000¥ | Strength + Agility, hits add to DV, the door resists with Body + Armor |
| Battering ram, fluid-motion | Acc 5, Reach 1, DV (STR + 3)P, AP −1, Avail 10R, 3,500¥ | two humans or one troll; Strength = the users' average |
| Pneumatic ram | Acc 6, DV 16P, AP −4, Avail 18R, 10,000¥ | four people to set up; fired by a pad or wirelessly |
| Shock ram | Acc 4, Reach 1, DV (STR + 2)P, AP −3, plus 12S(e), Avail 10R, 15,000¥ | anyone touching the door resists the shock; a glitch kills the batteries, a critical glitch shocks the user |
| Blast shield | DV 20P, AP −4, Avail 8R, 20,000¥ | a carried 2 × 1 m shaped charge; Acc 4 as a melee weapon (exotic skill) |
| Ultra-Glide lubricant | Avail 12, 30¥ per litre | crossing a coated surface: Gymnastics + Agility [Physical] (3) per metre; holding a coated item: Agility (4) |
| Hold-Fast spray | Acc −2, DV special, 10 shots, Avail 12, 50¥ | taser ranges; hardens in about 30 seconds; Strength (4) to break free; brittle after 2 hours, or permanent until solvent |
| Ares PED Mark III | Armor 12, Avail 10R, 2,500¥ | the "body bag": an armoured, sealable carry-bag with a GPS beacon |

## The gear catalogue, by page (R&G p. 18–85)

Not copied here; look items up by page. Melee weapons p. 18–22 (improvised weapons p. 22); unusual ranged weapons and arrowheads p. 22–29; firearms p. 29–42 (tasers to lasers, gauss rifle and flamethrowers); accessories and ammunition p. 42–45 (each ammo's called shots are under Ammo Whammy above); armour, environmental suits and armour modifications p. 45–85.

## Not covered here

- **Environment** (R&G p. 144–168): heat, cold, pollution, radiation, underwater operations and combat, space and low gravity. Use the core hazard rules in `hazards.md`; look up these pages when a run goes to such a place.
- **Tactics essays** (R&G p. 89–97): background on how the military, police, runners and gangs fight; useful for playing opposition, no rules.

## Rulings

Points where R&G is unclear or contradicts itself; play them this way.

- **Playing Possum** is headed "Simple Action" but its text says Complex. Play it as a Complex Action.
- **Dog Pile's** bonus sits in the book's layout next to Crossfire; Crossfire's own bonus is +3, Dog Pile's is +1 per 3 leader hits.
- **Crossfire** calls its first test "Small Group Tactics"; it is the same Small Unit Tactics skill.
- **RG3's** last rows read "46–70" and "70+"; treat 70 as the last metre of the 46–70 band.
- **Knee** effects: the summary table lists Stunned, Slowed, Winded; the full entry adds Knockdown and uses Composure (2) for the Stun. Play the full entry.
- **Location effects that need a test** (Stunned, Knockdown …) are bought with net hits like the others: the net hit buys the effect, the target still gets its resistance test.
- **Specific-target damage**: net hits on this called shot do not add DV; the DV limit is checked after damage resistance.
- **RG2's** examples column is offset in the book's layout; the assignment above (Body + Strength 2–4 Small, 5–10 Average, 11–15 Bulky, 16+ Large) follows the order of the sizes.
- **Base DV of explosives** rounds down (the book's lookup table matches that).
- **PI-Tac prices** and **Hold-Fast** stats are printed in a two-column layout that is easy to misread; the figures above follow each item's own stat line.
