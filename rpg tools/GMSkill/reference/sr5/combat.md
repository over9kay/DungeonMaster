# Shadowrun 5 — combat, damage, healing

Source: SR5 Core Rulebook, Combat chapter (printed pp. 158–209) and quick-reference tables (pp. 474–477). Own-words summary; numbers and terms exact.

## 1. Combat Turn sequence (p. 158)

A **Combat Turn ≈ 3 seconds** (20 Combat Turns = 1 minute).
1. **Roll Initiative**: Initiative attribute + Initiative Dice = **Initiative Score**. (Wound modifiers reduce Initiative.)
2. **Begin Initiative Pass**: highest score acts first. Ties: highest Edge, then Reaction, then Intuition, then coin toss.
3. **Action Phase**: declare and resolve. **Either two Simple Actions or one Complex Action**, plus **one Free Action** (usable any time later in the pass). Only one of two Simple Actions may be an attack.
4. Next highest score acts. After everyone acts, **subtract 10 from all Initiative Scores**; everyone still **above 0** gets another Initiative Pass. At 0 or less you get only one Free Action per pass.
5. When all scores are 0 or less, start a new Combat Turn (reroll).

- **Initiative Dice**: base 1D6; max **5D6** total. Astral 2D6 (Intuition × 2), cold-sim VR 3D6, hot-sim VR 4D6 (Data Processing + Intuition). Gaining dice mid-turn: roll the new dice and add now; losing dice: roll and subtract.
- Late arrivals roll normally and subtract 10 per pass already over.
- **Delayed action**: declare in your phase; act later at any point in that pass (before/after/with another), at **−1 dice pool**.
- **Edge**: Seize the Initiative (act first all turn) or Blitz (5D6 for one turn).

## 2. Actions (pp. 163–168)

- **Free**: Call a Shot, Change Linked Device Mode, Drop Object, Drop Prone, Eject Smartgun Clip, Gesture, Multiple Attacks, Run, Speak/Text/Transmit Phrase.
- **Simple**: Activate Focus, Call Spirit, Change Device Mode (Change Gun Mode; Free with linked smartgun), Command Spirit, Dismiss Spirit, Fire Bow, Fire Weapon (SS, SA, BF, FA-6 rounds), Insert Clip, Observe in Detail, Pick Up/Put Down Object, Quick Draw, Ready/Draw Weapon, Reckless Spellcasting, Reload Weapon (per table), Remove Clip, Shift Perception, Stand Up, Take Aim, Take Cover, Throw Weapon, Use Simple Device.
- **Complex**: Astral Projection, Banish Spirit, Cast Spell, Fire Full-Auto (10 rounds), Fire Long Burst or Semi-Auto Burst, Fire Mounted or Vehicle Weapon, Load and Fire Bow, Melee Attack, Reload (belt, break-action, cylinder, drum, internal magazine, muzzle-loader, speed loader), Rigger Jump In, Sprint, Summoning, Use Skill; most Matrix actions.
- **Interrupt** (take out of turn by spending Initiative Score; not if surprised before your first phase): **Block −5** (add Unarmed Combat to defence vs melee) · **Dodge −5** (add Gymnastics) · **Parry −5** (add melee weapon skill) · **Full Defense −10** (add **Willpower** to all defence tests for the rest of the Combat Turn; cumulative with the others) · **Hit the Dirt −5** (drop prone vs suppressive fire after using your Free Action) · **Intercept −5** (attack someone moving past within 1 + Reach m or breaking off melee).
- **Quick Draw**: (weapon skill) + Reaction [Physical] (3) — threshold 2 with a quick-draw holster; success = draw and fire as one Simple Action.
- **Take Aim**: each consecutive Take Aim gives **+1 die or +1 Accuracy** on the next attack; lost if you do any other action first. Also resets progressive recoil.
- **Stand Up** when wounded: Body + Willpower (2).
- **Movement**: walk Agility × 2 m, run Agility × 4 m per turn (Run = Free Action each pass running). Running: **−2** to your actions (not Sprint); charging into melee **+4** (net +2). Ranged attacks at a running target **−2**, sprinting target **−4**. Sprint: Running + Strength [Physical], +1 m/hit (dwarf, troll) or +2 m/hit (elf, human, ork).
- Reloading: removable clip (c) Simple to remove + Simple to insert; speed loader, fill clip/belt/drum/internal magazine/cylinder (Agility rounds), break action (2 rounds), muzzle-loader (1 tube), belt or drum swap — Complex; nock an arrow Simple.

## 3. Attack resolution (p. 173)

1. **Declare** (defender may choose Dodge/Parry/Block/Full Defense).
2. **Attack**: combat skill + Agility ± modifiers **[Accuracy]** (melee: [Physical limit] unless weapon Accuracy; spells: [Force]).
3. **Defend**: **Reaction + Intuition** ± modifiers (no limit) (+ Gymnastics/weapon skill/Unarmed if Dodge/Parry/Block; + Willpower if Full Defense). Defender ties or exceeds → miss. **Net hits add to DV.**
4. **Resist**: modified DV vs **Body + modified Armor** (Armor + AP; AP reduces armor; if AP takes armor to 0 or below you lose all armor dice but don't subtract from Body). **If modified DV < modified Armor, Physical damage becomes Stun.** Each hit reduces DV by 1; DV ≤ 0 = no damage.
5. **Apply**: 1 box per remaining DV.

- **Defending more than once**: **−1 to defence per previous attack** defended against this Combat Turn.
- Unaware defender: **no defence**; surprised (see §8).

## 4. Ranged modifiers (pp. 175–180)

**Range** (attacker dice): Short +0 · Medium −1 · Long −3 · Extreme −6.

| Weapon | Short | Medium | Long | Extreme (m) |
|---|---|---|---|---|
| Taser | 0–5 | 6–10 | 11–15 | 16–20 |
| Hold-out / Light pistol | 0–5 | 6–15 | 16–30 | 31–50 |
| Heavy pistol | 0–5 | 6–20 | 21–40 | 41–60 |
| Machine pistol | 0–5 | 6–15 | 16–30 | 31–50 |
| SMG | 0–10 | 11–40 | 41–80 | 81–150 |
| Assault rifle | 0–25 | 26–150 | 151–350 | 351–550 |
| Shotgun (flechette) | 0–15 | 16–30 | 31–45 | 45–60 |
| Shotgun (slug) | 0–10 | 11–40 | 41–80 | 81–150 |
| Sniper rifle | 0–50 | 51–350 | 351–800 | 801–1,500 |
| Light machinegun | 0–25 | 26–200 | 201–400 | 401–800 |
| Medium/Heavy MG | 0–40 | 41–250 | 251–750 | 751–1,200 |
| Assault cannon | 0–50 | 51–300 | 301–750 | 751–1,500 |
| Grenade launcher | 5–50* | 51–100 | 101–150 | 151–500 |
| Missile launcher | 20–70* | 71–150 | 151–450 | 451–1,500 |
| Bow | 0–STR | to STR×10 | to STR×30 | to STR×60 |
| Light / Medium / Heavy crossbow | 0–6 / 0–9 / 0–15 | 7–24 / 10–36 / 16–45 | 25–60 / 37–90 / 46–120 | 61–120 / 91–150 / 121–180 |
| Thrown knife | 0–STR | to STR×2 | to STR×3 | to STR×5 |
| Shuriken | 0–STR | to STR×2 | to STR×5 | to STR×7 |
| Grenade, standard / aerodynamic | 0–STR×2 | to STR×4 | to STR×6 / ×8 | to STR×10 / ×15 |
*Launcher minimum range 5 m (arming distance).

**Environmental modifiers** (use the worst column; one condition per column): Clear / full light / no wind / short range: 0 · light rain-fog-smoke / partial light, weak glare / light winds / medium: **−1** · moderate / dim light, moderate glare / moderate winds / long: **−3** · heavy / total darkness, blinding glare / strong winds / extreme: **−6** · two or more conditions at the −6 level: **−10**. Vision enhancements offset (ultrasound ignores light within 50 m; thermographic, low-light, flare compensation help).

**Attacker situational modifiers:** firing from cover with an imaging device −3 · from a moving vehicle −2 · in melee combat −3 · running −2 · off-hand weapon −2 · wounded −wound modifier · **blind fire −6** · **called shot −4** · previously aimed (Take Aim) +1 die or +1 Accuracy · **wireless smartgun +1 (gear) / +2 (implanted)**.

**Defense modifiers:** defender inside a moving vehicle +3 · prone −2 · unaware: no defence · wounded −wound modifier · longer Reach: attacker longer −1 per point of net Reach, defender longer +1 per point · receiving a charge +1 · each previous attack defended −1 · flechette shotgun narrow −1 / medium −3 / wide −5 · full-auto (Complex) −9 · long burst or full-auto (Simple) −5 · burst or semi-auto burst −2 · in melee targeted by ranged attack −3 · defender running +2 · **Good Cover +4** · **Partial Cover +2** · targeted by area-effect attack −2.

### Firing modes (p. 180)

| Mode | Defense modifier | Rounds | Action |
|---|---|---|---|
| Single-Shot (SS) | 0 | 1 | Simple; no recoil |
| Semi-Automatic (SA) | 0 | 1 | Simple |
| Semi-Automatic Burst (SB) | −2 | 3 | Complex |
| Burst Fire (BF) | −2 | 3 | Simple |
| Long Burst (LB) or Full Auto (Simple) | −5 | 6 | Complex (LB) / Simple (FA) |
| Full Auto (Complex) | −9 | 10 | Complex |
| Suppressive Fire | Duck or Cover | 20 | Complex; no recoil |

- Short of bullets: each modifier reduced by 1 per bullet short. Bursts can instead be split among multiple targets (Multiple Attacks).
- **Recoil**: Recoil Compensation = **1 (free) + (Strength ÷ 3, round up) + weapon/accessory RC**. Every bullet fired in the Combat Turn adds 1 to *progressive recoil*; the penalty = rounds fired (cumulative across phases) − RC (never a bonus). Resets when you spend a phase not firing (or Take Aim). Two guns: total bullets both weapons, RC of both weapons added.
- **Suppressive fire** (p. 179): Complex Action, 20 rounds, ignores recoil. Suppress a **triangle projecting from the shooter** to a chosen distance (up to max range), **10 m wide at its end, 2 m high**. Roll (weapon skill) + Agility [Accuracy]; the hits become the threshold. Until the end of the Combat Turn (or until the shooter does something else), anyone entering/staying in the area who isn't behind full cover or prone makes **Reaction + Edge (hits)**; failure = hit for the weapon's **base DV** (modified by ammo only). Hit the Dirt (Interrupt, −5) or a Free Action Drop Prone avoids the test. Short of bullets: −1 m width per 2 bullets short.
- **Flechette shotgun choke** (p. 180): **Narrow**: target −1 defence at all ranges. **Medium**: short −1 DV, −3 defence, up to 2 targets in 2 m · medium −3 DV, −3 def, 3 targets in 4 m · long −5 DV, −1 Accuracy, −3 def, 4 targets in 6 m · extreme −7 DV, −1 Accuracy, −3 def, 6 targets in 8 m. **Wide**: short −3 DV, −5 def, 2 targets in 3 m · medium −5 DV, −5 def, 3 targets in 6 m (approx. per book) · long −7 DV, −1 Accuracy, −5 def, 4 targets in 9 m · extreme −9 DV, −1 Accuracy, −5 def, 6 targets in 12 m.

### Grenades and launchers (pp. 182–184)
- Throwing: Throwing Weapons + Agility [Physical] (3) test; launchers Heavy Weapons + Agility [Accuracy] (3). Miss → **scatter**: standard grenade (1D6 − hits) m · aerodynamic (2D6 − hits) m · grenade launcher (3D6 − hits) m · missile launcher (4D6 − hits) m · rocket launcher (5D6 − hits) m; direction 2D6 on the scatter diagram (7 = beyond target, 2/12 = back toward thrower). Glitch: doubles scatter; critical glitch: detonates on the thrower.
- **Blast**: no defence test against the explosion itself — everyone in the blast resists with Body + Armor. DV drops with distance from the point of detonation by the weapon's blast rating (e.g. −1/m, −2/m; see gear table). In confined spaces the blast reflects off walls and hits again ("chunky salsa" — damage from each reflection stacks).

## 5. Called shots (pp. 178, 195–196)

**−4** dice pool and a **Free Action** (Call a Shot) on top of the attack. Options:
- **Blast out of Hands**: knock an item out of the target's hand, no damage; defender rolls normally; the item lands (net hits − 1) m away, away from the shooter.
- **Dirty Trick**: on ≥1 net hit, the target takes **−4** on their next action.
- **Harder Knock**: a Stun weapon does Physical damage instead (same DV).
- **Knock Down (melee only)**: declare it; if you get more hits than the defender, compare **Strength + net hits** to the defender's **Physical limit**; if higher, they fall (no damage). You may follow them down; glitch = you fall too; critical glitch = only you fall.
- **Shake Up**: target loses **5 Initiative Score** in addition to damage (may lose their last Action Phase).
- **Splitting the Damage**: target must wear armor and the attack's AP must be less than that armor: damage is split between Stun and Physical (odd point to Stun); if modified DV < modified Armor, only half damage, all Stun.
- **Trick Shot**: showy shot (shooting a cigarette from a mouth) — gives a bonus on later Intimidation.
- **Vitals** (and other specific locations): **+2 DV**.
- (Vehicles: tires etc., −2 dice per flat tire to Vehicle tests.)
- **Knockdown in general (p. 194)**: if the boxes taken from one attack (Stun or Physical, after resistance) **exceed the target's Physical limit**, they're knocked down (forced Drop Prone); **10+ boxes always** knock down. Gel rounds reduce the Physical limit by 2 for this comparison.

## 6. Melee (pp. 184–188)

- Attack: Blades/Clubs/Unarmed Combat/Exotic + Agility [Physical limit or weapon Accuracy] vs **Reaction + Intuition** (+ Parry/Block/Dodge/Full Defense). Unarmed damage **(Strength)S**; weapons list (STR + x) DV.
- Melee weapon Accuracy guide: purpose-made 5 · improvised (golf club, pan) 4 · unwieldy objects (chair, fridge) 3; broken −1. Ranged: most 4–5, specialised 6+, improvised 3.
- **Melee modifiers**: attacker charging +2 (+4 charge bonus with −2 running) · attacker prone −1 · called shot −4 · multiple targets: split pool · superior position +2 · off-hand −2 · attacker wounded −wound modifier · defender receiving a charge +1 · environmental/visibility (Use the Light) · friends in melee +1 or Teamwork · opponent prone +1 · touch-only attack +2.
- **Reach**: each net point of Reach: −1 defence for the shorter-Reach defender, +1 for the longer (troll natural +1).
- **Grappling** (subduing, p. 195): Unarmed Combat attack; net hits = hold; escape Complex Action Unarmed Combat + Strength [Physical] vs threshold = holder's net hits.
- **Multiple Attacks (p. 196)**: Free Action; split the dice pool between targets; one Edge pushes the whole pool before splitting.

## 7. Damage and condition (pp. 169–172)

- **Physical CM** = (Body ÷ 2, round up) + 8; **Stun CM** = (Willpower ÷ 2, round up) + 8. Wound modifier **−1 per 3 boxes** on each track (applies to all tests except damage/toxin/direct-spell resistance and similar, and to Initiative).
- **Stun track full** → unconscious. **Excess Stun**: every **2 full boxes** carry over as **1 Physical** box.
- **Physical track full** → unconscious and near death: further damage goes into **overflow boxes = Body** (+ augmentation bonuses, + Will to Live). **If overflow damage exceeds Body (overflow track filled and more), the character dies**; until then they survive with prompt medical attention (First Aid/Medicine, Stabilize spell). Untreated characters in overflow keep worsening at the GM's pace (book: get help before the overflow fills).
- **Armor**: highest single armor rating counts, plus **accessories** (helmets, shields, marked "+X") which add; if accessory bonuses exceed Strength, **−1 Agility and Reaction per 2 full points** over.
- **Special damage types (pp. 170–173)**:
  - **Acid**: also reduces target armor by 1; continues each Combat Turn at base DV −1 per turn, eating 1 armor per turn until neutralised.
  - **Cold**, **Fire**, **Electricity**: chemical/fire/insulation (nonconductivity) armor upgrades add their rating to Armor vs that type. **Electricity**: if damaged, **−1 dice pool** on all actions and defence (not resistance) for 1 Combat Turn and **−5 Initiative Score** immediately; further hits extend the duration by 1 turn each (don't stack). Most electricity weapons do Stun and may disable electronics.
  - **Fire**: an item that catches fire takes DV **3** at the end of each Combat Turn, +1 DV per turn until out; fighting the fire: Agility + Intuition, each hit −1 DV. Fire AP: open flame −2, fire spells −Force, flame weapons −6.
- **Fatigue**: sprinting repeatedly 1S cumulative per consecutive sprint (running: every 3 minutes). Environments: fatigue intervals Mild 6 hours · Moderate 3 hours · Harsh 60 minutes · Extreme 1 minute · Deadly 6 seconds (2 Combat Turns); starts 1S and increases. Hunger/thirst/sleep after 24 hours: intervals hunger 6 days, thirst 2 days, sleep 3 hours.
- **Falling**: falls over **3 m** do Physical DV = meters fallen, **AP −4**. Falling distance 50 m first turn, 150 m second, 200 m per turn after (terminal).

## 8. Surprise (pp. 192–194)

- GM may first call a (secret) Perception test to notice the threat; success = **alerted**. Then **all participants** make a **Surprise test: Reaction + Intuition (3)**, no limit; **alerted characters +3 dice** (Combat Paralysis −3). **Failure: lose 10 from Initiative Score** (at the roll or immediately mid-turn) and you're **surprised until your next Action Phase**: **no Defense test** when attacked, no Free/Interrupt actions (Full Defense, Dodge, Drop Prone, Take Cover) before then. Objects (barriers, foci, programs, IC) can't be surprised.

## 9. Barriers (p. 197)

| Barrier | Structure | Armor | Examples |
|---|---|---|---|
| Fragile | 1 | 2 | standard glass |
| Cheap material | 2 | 4 | drywall, plaster, door, regular tire |
| Average material | 4 | 6 | furniture, plastiboard, ballistic glass |
| Heavy material | 6 | 8 | tree, hardwood, dataterm, light post, chain link |
| Reinforced material | 8 | 12 | densiplast, security door, armored glass, Kevlar wallboard |
| Structural material | 10 | 16 | brick, plascrete |
| Heavy structural | 12 | 20 | concrete, metal beam |
| Armored/reinforced | 14 | 24 | reinforced concrete |
| Hardened | 16+ | 32+ | blast bunkers |

- Each square meter (~10 cm thick) has boxes = Structure. Resist with Structure + Armor (GM may buy hits). If modified DV doesn't exceed the barrier's (AP-modified) Armor, it does nothing. Shooting through: barrier resists first, leftover damage passes to the target; target fully hidden → **−6 blind fire** but the defender counts as unaware. Destroying barriers: unopposed attack, DV adjusted by attack type (explosives/AV strong; bullets only make holes).

## 10. Vehicles and chases (pp. 198–207)

- Vehicle stats: Handling, Speed, Acceleration, Body, Armor, Pilot, Sensor, Seats. Handling = limit for manoeuvring tests; Speed = limit where raw speed matters.
- **Vehicle test**: (vehicle skill) + Reaction **[Handling]** (Complex Action per manoeuvre). Thresholds: **Easy 1** (merging, passing, sudden stop, turn < 75°) · **Average 2** (avoiding an obstacle, narrow spot, 75–130° turn) · **Hard 3** (hairpin > 130°, stoppie, driving through a mall) · **Extreme 4+** (jumping an obstacle, a space just big enough). Plus **terrain**: Open +0 (highways, flat plains, open sea, clear sky) · Light +1 (main streets, rolling hills, docks, intracity air traffic) · Restricted +2 (side streets, light woods, rocky slopes, light traffic, shallow water, heavy air traffic, low flying over heavy terrain) · Tight +4 (back alleys, heavy woods, steep slopes, high traffic, swamp, heavy rapids, flying at street level, winding canyons). Modifiers: light/visibility from the environmental table; pilot wounded −wound mod; damaged vehicle −damage modifier to Handling (min 1); **AR +1 Handling, VR +2 Handling**; pilot unaware = no test. Failure → loss of control / second test to avoid a crash; glitch almost always, critical glitch always = crash. Uncontrolled vehicles with a Pilot program revert to it; without one they keep their heading and can't defend.
- Vehicle damage: resisted with Body + Armor (buy hits for big pools). Attacks on passengers: passengers always have **Good Cover** plus the **+3** moving-vehicle defence; passengers defending inside a vehicle −2; firing a non-mounted weapon out of a vehicle −2. Ramming, suppressive fire, shotgun spreads and area attacks hit vehicle and passengers alike.
- **Ramming** (tactical): a melee-style attack: Pilot skill + Reaction [Handling] vs. pedestrian Reaction + Intuition, or another driver's Reaction + Intuition [Handling]. Ramming DV by speed (m/turn): 1–10 **Body ÷ 2** · 11–50 **Body** · 51–200 **Body × 2** · 201–300 **Body × 3** · 301–500 **Body × 5** · 501+ **Body × 10**. The rammer resists **half** (round up). Characters resist with Body + Armor at **−6 AP**. After a ram, Vehicle tests to keep control: threshold 2 for the rammer, 3 for the rammed.
- **Chase combat** (p. 203): each turn the GM sets a **Speed** or **Handling** environment; distance is in **Chase Ranges**: Short (0–10 m speed / 0–5 m handling) · Medium (11–50 / 6–20) · Long (51–150 / 21–80) · Extreme (beyond). Chase actions: **Catch-Up/Break Away** (any range; change Range Categories up to Acceleration with Reaction + vehicle skill [Speed or Handling] (manoeuvre threshold)), **Cut-Off** (Short only; force the target to crash), **Ram** (Short only; limit Speed or Handling by environment; target takes the rammer's Body + net hits, rammer takes half its Body), **Stunt** (any range; the pursued vehicle sets a dangerous manoeuvre the pursuers must match, threshold by environment and terrain), plus firing weapons. Shot-out tires: −2 dice per flat to Vehicle tests.

## 11. Healing (pp. 205–208)

- **First Aid**: needs a medkit (even out of supplies), within **1 hour** of the injury: **First Aid + Logic [Mental] (2)**, medkit rating adds dice and to the limit; **each net hit removes 1 box**; halved (round up) if the patient wears full-body armor; healing takes 1 Combat Turn per box; one First Aid per set of injuries. Critical glitch: +1D3 boxes. Untrained with a medkit: Logic − 1 + medkit rating.
- **Natural recovery**: **Stun — Body + Willpower (1 hour) Extended test**, each hit heals 1 box. **Physical — Body × 2 (1 day) Extended test**, each hit heals 1 box; glitch doubles that interval's time; critical glitch +1D3 boxes and doubles the time. Both tracks heal as Extended tests at their own rates.
- **Medical care (Medicine + Logic [Mental])**: tending 30 minutes per day (Physical) or 10 minutes per hour (Stun); hits add as bonus dice to the patient's natural recovery tests. Medkits on wireless can auto-roll (rating × 2) unattended.
- **Magical healing**: Heal spell (see `magic.md`), heals Physical only, once per set of injuries, Essence loss impedes (cyberware raises threshold).
- **Healing modifiers** (selected): poor conditions −2, bad −3, terrible −4; Quick Healer +2; magic resistance etc.; augmentations (biocompatibility); patient's Essence for magical healing.
