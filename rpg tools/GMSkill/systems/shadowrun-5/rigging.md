# Shadowrun – rigging, vehicles and drones

Open this when a rigger jumps in, a drone joins a fight, someone shoots from a car, or a chase starts. Sources: vehicles and vehicle combat (Core p. 198-205), vehicle-mounted weapons and sensors (Core p. 183-184), the rigger chapter (Core p. 264-271). Matrix rules a rigger lives by (marks, noise, biofeedback, dumpshock, link-lock, Full Matrix Defense, Reboot Device) are in `matrix.md`. Vehicle and drone stat lines are in the gear chapter (Core p. 461-466; `gear.md`).

## Vehicle numbers (Core p. 199, 461)

| Number | What it does |
|---|---|
| **Handling** | limit for Vehicle tests where manoeuvring matters (`on-road/off-road`) |
| **Speed** | limit for Vehicle tests where raw speed matters; sets the movement rate |
| **Acceleration** | range categories it can move in one Combat Turn (chases) |
| **Body** | size and sturdiness; half of its soak pool |
| **Armor** | the other half of the soak pool |
| **Pilot** | the built-in autopilot; stands in for every Mental attribute and Reaction when no metahuman drives |
| **Sensor** | limit for its Perception and detection tests |
| **Seating** | people it holds (the driver included); one seat also holds 250 kg of cargo. Up to 150% of seats can be crammed in, at -1 Speed and -1 Handling |

- **Condition monitor**: vehicle **12 + Body / 2**, drone **6 + Body / 2**, rounded up (Core p. 199).
- Vehicles and drones **ignore Stun**; electrical attacks count as Physical against them.
- **Weapon mounts**: up to unmodified Body / 3 (rounded down). Standard mounts take an assault rifle or smaller and 250 rounds; a heavy mount counts as two and takes any weapon with 500 belted rounds or up to Body rockets or missiles. Mounts are remote-operated with a 90-degree arc; manual operation can be added to vehicles, not drones (Core p. 461-462).
- **Rigger interface**: lets a rigger jump in, by cable or wireless. Drones have one built in; most civilian vehicles need it added (1,000¥, Avail 4); military and police vehicles come with it (Core p. 265, 461).

## Vehicle tests (Core p. 199-201)

Ordinary driving needs no test (unless the driver is Incompetent). In danger, the driver rolls **Vehicle skill + Reaction [Handling]**, or [Speed] when top speed decides, against a threshold:

| Situation | Threshold | Examples |
|---|---|---|
| Easy | 1 | merging, passing, sudden stop, drift, turn under 75 degrees |
| Average | 2 | dodging an obstacle, a narrow gap, a tight turn (75-130 degrees) |
| Hard | 3 | hairpin, a stoppie on a bike, driving through a mall, a turn over 130 degrees |
| Extreme | 4+ | jumping an obstacle, a gap barely wider than the car, stunts out of an action film |
| Jumped in with a control rig | - rig rating | to no less than 1 |

**Terrain** raises the threshold: open (highway, plain, open sea, clear sky) +0; light (main streets, rolling hills, docks, city air traffic) +1; restricted (side streets, light woods, rocky slopes, light traffic, shallow water, heavy air traffic, low flight over rough ground) +2; tight (back alleys, heavy woods, steep slopes, heavy traffic, swamp, rapids, flying at street level or through canyons) +4.

**Modifiers**:
- Poor visibility (fog, smoke, heavy rain): the Visibility column of the environment table (Core p. 175; `combat.md`). Darkness: its Light column. Vision gear mitigates as usual.
- Pilot caught unaware (surprised): no Vehicle test at all against what surprised them.
- Pilot wounded: wound modifier on the dice.
- Damaged vehicle: its own damage modifier comes off **Handling**, minimum 1 (Ruling: -1 per 3 boxes filled, as for people).
- Driving with AR: +1 Handling; with VR: +2 Handling (this raises the limit, not the dice).
- Shot-out tyres: -2 dice per flat tyre (Core p. 205).

**Vehicle skills** (all linked to Reaction; Core p. 146-147): Pilot Ground Craft (default yes), Pilot Watercraft (default yes), Pilot Aircraft (no), Pilot Walker (no), Pilot Aerospace (no), Pilot Exotic Vehicle (one per vehicle, no). Each also covers remote operation. **Gunnery** (Agility, default yes) fires any vehicle-mounted weapon.

**Crashes** (Core p. 201-202): they happen when a Vehicle test fails on a collision course, in rams, or when you decide an uncontrolled vehicle hits something. Make them rare and memorable.
- The vehicle and everyone in it take **DV = the vehicle's Body**, resisted with Body + Armor at **AP -6**. For a passenger, it is Stun if the vehicle's Body is lower than the passenger's Armor, else Physical.
- Everyone aboard rolls **Composure (4)**: for each hit short, -1 die on all actions for that many Combat Turns.

**Travel speeds** for long trips (Core p. 200), averages: walking 5 km/h (rough or mountain ground a half to a quarter; hustling doubles it but costs Fatigue, `hazards.md`); bicycle 25 km/h; car on GridGuide 80 km/h in town, 120 km/h cross-country; small powerboat 25, larger 65, speedboat 130, yacht 60, big ship 35 km/h; rotorcraft 220 km/h open country, 140 km/h over a city, tilt-wing up to 300; prop plane 250, small jet 1,000, airliner 800 km/h.

## Tactical vehicle combat (Core p. 202-203)

Used when vehicles and people on foot share a fight (a getaway, a drive-by). The vehicle is an extension of its driver; Initiative is normal.

**Movement**: the driver picks the movement rate at the start of each Combat Turn (you decide how fast speed can change between turns):

| Speed | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Walking rate (m/turn) | 5 | 10 | 20 | 40 | 80 | 160 | 320 | 640 | 1,280 | 2,560 |
| Running rate (m/turn) | 10 | 20 | 40 | 80 | 160 | 320 | 640 | 1,280 | 2,560 | 5,120 |

**Keeping control**: the driver must spend **at least one Complex Action per Combat Turn** driving (Control Vehicle or a Vehicle test), or the vehicle is **uncontrolled** at the end of the turn.
- In an uncontrolled vehicle everyone aboard takes **-2 dice on all actions**.
- If nobody regains control with a Vehicle test within a Combat Turn: a vehicle with a Pilot takes over on autopilot (one Complex Action) and drives with the traffic; without one (or with the Pilot disabled) it keeps its last heading, cannot defend, and only slows down (or holds speed if the accelerator is jammed) until you say it crashes.
- GridGuide and autonav count as the Pilot in control.

**Driver and passenger actions**:
- **Free: Change Linked Device Mode**: a rigger or a driver with a neural link switches sensors, ECM, weapons and other systems on or off, or calls up a status report. Switched-on sensors, ECM and ECCM work from the next Action Phase, even if the driver has no more actions.
- **Simple: Use Sensors**: driver or passenger detects or locks onto targets (sensor tests below).
- **Simple: Use Simple Device**: switch an onboard system by hand.
- **Complex: Control Vehicle**: keeps it under control for the whole Combat Turn; any of the driver's Complex Actions in the turn will do.
- **Complex: Fire a Vehicle Weapon**: any firing mode (Core p. 183).
- **Complex: Make Vehicle Test**: a manoeuvre. Failure may make the vehicle uncontrolled or call for a second test to avoid a crash; a glitch almost always crashes it; a critical glitch always does.
- Using other onboard gear is usually Complex.

**Ramming** (a melee attack with the vehicle): the target must be within the Walking rate, or the Running rate at -3 dice. The driver rolls **Vehicle skill + Reaction** (the book names no limit; use Handling); a pedestrian defends with Reaction + Intuition (Dodge or Full Defense allowed, not Block or Parry), another driver with **Reaction + Intuition [Handling]**. If the rammer wins:

| Speed (m/turn) | 1-10 | 11-50 | 51-200 | 201-300 | 301-500 | 501+ |
|---|---|---|---|---|---|---|
| Base DV | Body / 2 | Body | Body x 2 | Body x 3 | Body x 5 | Body x 10 |

Body is the ramming vehicle's. The target resists normally (a person with Body + Armor at AP -6); the rammer takes half the DV (rounded up). Then both drivers make a Vehicle test to keep control, threshold 2 for the rammer and 3 for the one rammed; a failure leaves that vehicle uncontrolled and unable to act until control returns.

**Suppressive fire on vehicles** (Core p. 200): it can cover everyone in a vehicle. Passengers get the vehicle's cover on defence; one who Hits the Dirt is not out of the area but adds the vehicle's Armor to their soak. A weapon whose DV does not exceed the vehicle's Armor cannot get through. The driver may roll Reaction + Edge to take the whole vehicle out of the area.

## Chase combat (Core p. 203-205)

Used when every side is in moving vehicles. Each Chase Combat Turn:
1. You set the **chase environment** for this turn: **Speed** (open road, field, calm water, clear sky; long sight lines, the quarry may be beyond 300 m and still seen) or **Handling** (winding streets, foothills, a crowded harbour, street-level flying; also clutters shots between vehicles).
2. Set the **chase range** between vehicles (or groups moving together, with one leader rolling for the group).
3. Everyone rolls Initiative.
4. In Initiative order, drivers take **chase actions** or normal actions; passengers take normal actions only.

| Range | Speed environment | Handling environment |
|---|---|---|
| Short | 0-10 m | 0-5 m |
| Medium | 11-50 m | 6-20 m |
| Long | 51-150 m | 21-80 m |
| Extreme | 151-300 m | 81-150 m |

**Chase actions** (all Complex; the limit is Speed in a Speed environment, Handling in a Handling one):
- **Catch-up / Break Away** (any range): Reaction + Vehicle skill [Speed or Handling] against a manoeuvre threshold (the vehicle test and terrain tables); each hit above it shifts one range category closer or farther, up to the vehicle's Acceleration. Leaving Extreme range: the pursuer may roll the same test to keep the quarry in sight.
- **Cut-off** (Short only): opposed Reaction + Vehicle skill [Handling]; if the actor wins, the target makes an immediate Vehicle test, threshold = the actor's net hits, or crashes.
- **Ram** (Short only): opposed Vehicle skill + Reaction [Speed or Handling]; if the rammer wins, the target takes the rammer's Body + net hits as DV, the rammer half its own Body.
- **Stunt** (any range, by the vehicle being chased): you set the threshold from the manoeuvre and terrain tables; Vehicle skill + Reaction [Speed or Handling]. Failure: the vehicle goes out of control (it may crash, damaging it and everyone aboard; or slow, letting every pursuer gain a range category; or worse). Success: every pursuer must pass a Vehicle test at the same threshold or fall back one range category; a pursuer already at Extreme loses the quarry (you decide whether it can be found again).

**Passengers** attacking anything outside the vehicle with a weapon not mounted on it take **-2** (Core p. 205; the same as firing from a moving vehicle, Core p. 177).

## Attacks on vehicles and passengers (Core p. 205)

- An attack targets either the **vehicle** (passengers unharmed) or the **passengers** (vehicle unharmed). Exceptions that hit both, each resisting the damage: ramming, suppressive fire, area attacks (grenades, rockets) and shot-firing shotguns.
- **Defending the vehicle**: the driver rolls **Reaction + Intuition**; a drone rolls **Pilot + autosoft [Handling]** (see Drones). A jumped-in rigger uses their own Reaction + Intuition (the hot-sim die does not apply: Core p. 266 names only control, Gunnery and Sensor tests).
- **Evasive driving** (a Free Action in the book; any time, like Full Defense): the vehicle's Full Defense. The driver takes **-10 Initiative** and adds **Intuition** to the defence pool against attacks (as for Full Defense, for the rest of the Combat Turn). Not against rams.
- **Damage to a vehicle**: Body + Armor (AP applies to the Armor). If the attack's modified DV does not exceed the vehicle's modified Armor, it does nothing (see Rulings). Big vehicles: buy hits (4 dice = 1 hit) instead of rolling large pools.
- **Called shots on vehicles**: the usual called-shot rules (Core p. 195; `combat.md`), or aim at one part (window, sensor, tyre ...): you decide the effect from the DV; usually the part is destroyed. Each flat tyre: -2 dice on Vehicle tests.
- **Attacking passengers**: a normal attack, but passengers always count as in **Good Cover** (+4 defence), on top of **+3** for being in a moving vehicle; Blind Fire may also apply to the attacker. Passengers defending inside take **-2 dice** (no room to move), and add the vehicle's **Armor** to their own.

## Vehicle weapons and sensors (Core p. 183-184)

- **Gunnery**: normal ranged-combat rules and modifiers apply. A mount worked by hand (a door gun) is **Gunnery + Agility [Accuracy]**; a remote-operated mount (fired by a rigger, jumped in or by Control Device) is **Gunnery + Logic [Accuracy]**. Firing a vehicle weapon is a **Complex Action** in any mode. A mounted weapon's recoil compensation is the vehicle's Body plus the weapon's own RC (Core p. 176). Handheld weapons fired from a moving vehicle take -2; a parked vehicle gives none of this, only cover.
- **Drone gunnery**: an autonomous drone attacks with **Pilot + [Weapon] Targeting autosoft [Accuracy]**. Without a matching Targeting autosoft it cannot fire that weapon.
- **Sensor tests** (detecting with sensors): a character rolls Perception + Intuition [Sensor]; a vehicle or drone rolls Pilot + Clearsight [Sensor]. A target trying to stay unseen opposes with: a person or critter Sneaking + Agility [Physical]; a driven vehicle Sneaking + Reaction [Handling] (the book calls it Infiltration; its dice may not exceed the driver's Vehicle skill); a drone Pilot + [Model] Stealth [Handling]. The detector's pool takes the **signature** modifier: large vehicles (trucks, trains, zeppelins, airliners) +3; electric vehicles -3; metahumans and critters -3; drones -3; microdrones -6.
- **Passive targeting**: the vehicle's **Sensor** replaces the weapon's Accuracy as the limit; the attacker rolls **Gunnery + Logic [Sensor]**, with the target's signature modifier on the dice. A drone: Pilot + Targeting [Sensor].
- **Active targeting**: first a **Sensor test** to lock on (a Simple Action), opposed by the target's sensor defence. Net hits come **off the target's defence** against every attack on it while the lock holds; no hits, no lock and no active-targeting attack. No new test is needed for later shots.
- **Sensor defence** (to break a lock already made, an action that is an opposed test): person or critter Sneaking + Agility [Physical]; vehicle Sneaking (Vehicle) + Reaction [Handling]; drone **Pilot + [Model] Evasion [Handling]** (Core p. 184 table). If the lock breaks, a new one needs another action.

## The control rig (Core p. 265-266, 452)

An implant (Essence = rating; rating 1 43,000¥ Avail 5R, rating 2 97,000¥ 10R, rating 3 208,000¥ 15R) with a sim module, a data port and a metre of cable built in (a free datajack). While **jumped in** its rating:
- adds that many **dice** to Vehicle skill tests;
- adds to the vehicle's **Handling, Speed and Sensor**, and the **Accuracy** of mounted weapons the rigger fires (all limits);
- takes that much off the **threshold** of Vehicle tests, to no less than 1.

It is one effect; apply it once. Sheet: `Augmentations: Control rig 2`. A technomancer's Mind over Machine echo counts as a control rig (`matrix.md`).

## Who is in control (Core p. 265)

A device answers to one controller at a time. Highest first: **rigger** (jumped in), **remote** (Control Device), **manual** (hands on the controls), **autopilot** (needs a Pilot). A higher method overrides a lower one; once overridden, methods equal or lower are locked out until the Initiative Pass after the controller lets go (by choice or not).

### Jumped in (Core p. 241, 266)

- Needs a control rig, a rigger interface on the vehicle, and ownership of it or **3 marks** on it. Owner, or with the owner's leave: no test. Otherwise **Jump Into Rigged Device**: Electronic Warfare + Logic [Data Processing] v. Willpower + Firewall. Not while someone else is jumped in.
- Cost: **Complex** from AR, **Simple** if already in VR, **Simple** straight from the body when cabled into the vehicle or the RCC.
- The rigger is in **VR**: body limp, icon merged with the vehicle's. **Cold-sim**: Data Processing + Intuition + 3D6 Initiative, biofeedback Stun. **Hot-sim**: Data Processing + Intuition + 4D6, **+1 die** on Matrix actions and on Vehicle, Gunnery and Sensor tests, biofeedback Physical. (Data Processing of the device running the persona: commlink or RCC.)
- While jumped in, hackers can target only the rigger's persona and its device, not the vehicle (Core p. 269).
- **Wireless rigging** suffers noise like any Matrix action; a cable removes it.
- **Jumping out**: Switch Interface Mode (to VR or AR). With an RCC, Jump Into Rigged Device takes you straight into another drone on its PAN.

### Remote (Control Device; Core p. 238)

The rigger's own skill + attribute, limit the task's normal limit or the controlling device's Data Processing, whichever is lower; no control-rig bonus. Marks: 1 for a Free deed, 2 Simple, 3 Complex (ownership counts as 4). Driving remotely: Vehicle skill + Reaction [Handling, at most Data Processing]. Firing: Gunnery + Logic (see Rulings). Same order to several owned drones costs nothing extra.

### Autonomous: Pilot and autosofts (Core p. 269-270)

- A drone's **Device Rating = its Pilot**, and so are all its Matrix attributes.
- The **Pilot** stands in for every Mental attribute and for Reaction; **autosofts** stand in for skills. Tests are **Pilot + autosoft rating [limit]**.
- **Odd orders**: faced with something new, confusing or complicated, the Pilot rolls **DR x 2** against a threshold you set (in secret). On a failure it carries on as before, or stops and asks for orders.
- Pilots are dim ("dog-brains"), tied to their vehicle; one cannot be moved to another vehicle.
- **Autosofts**: rating 1-6; price rating x 500¥, Avail rating x 2 (Core p. 442). A drone runs as many autosofts and programs as **half its DR, rounded up**; swapping one is a Complex Matrix action. [Model] autosofts work for one drone or vehicle model only, [Weapon] ones for one weapon model.
  - **Clearsight**: Perception.
  - **Electronic Warfare**: the skill.
  - **[Model] Evasion**: avoiding sensor locks (sensor defence).
  - **[Model] Maneuvering**: the Pilot skill for that model.
  - **[Model] Stealth**: Sneaking for the drone.
  - **[Weapon] Targeting**: Gunnery with that weapon.
- A drone slaved to an RCC and running no autosofts of its own uses the ones the RCC **shares**, even beyond its own slots.

## Drones (Core p. 269-270)

| Test | Autonomous | Jumped in |
|---|---|---|
| Initiative | Pilot x 2 + 4D6 | the rigger's VR Initiative |
| Perception | Pilot + Clearsight [Sensor] | Perception + Intuition [Sensor] |
| Sneaking | Pilot + Stealth [Handling] v. Perception + Intuition [Mental] | Sneaking + Intuition [Handling] v. the same |
| Attack | Pilot + Targeting [Accuracy] | Gunnery + Logic [Accuracy + rig] |
| Manoeuvre, chase | Pilot + Maneuvering [Handling or Speed] | Vehicle skill + Reaction [Handling or Speed + rig], + rig dice |
| Defence | Pilot + Maneuvering [Handling] | Reaction + Intuition |
| Damage | Body + Armor | Body + Armor; then the rigger's biofeedback |

- Both ways, the drone uses its whole sensor suite. When sneaking, a drone's Matrix icon gives it away to anyone scanning the Matrix: run it silent.
- **Two tracks**: Physical (6 + Body / 2) and Matrix (8 + DR / 2). Either one full ends it: wrecked, or bricked. Repair: Physical damage by building and repairing (`skills.md`); Matrix damage as in `matrix.md`. Past a point, a new drone is cheaper.
- Commands from an RCC (or Send Message, or Control Device) are carried out in the **drone's** Action Phase. Contradicting orders at the same control level before it acts: it does none of them and reports an error.

## Rigger command console (Core p. 266-268)

A briefcase-sized commlink built to run drones, with DR, Data Processing and Firewall; it cannot be reconfigured.

- **PAN**: up to **DR x 3** slaved drones. Usual master and slave rules (`matrix.md`): each part of a drone's defence uses the better of its own and its master's number (the rigger's Willpower against the drone's DR, the RCC's Firewall against its own); not against a hacker cabled to the drone; a mark on a slave is also a mark on the RCC.
- **Data Processing** sets the rigger's VR Initiative and limits all command tests. **Firewall** guards the whole network.
- **Noise Reduction** and **Sharing**, set at boot, together no more than the DR; change the split with Change Device Mode (see Rulings). Noise Reduction adds to other noise reduction. **Sharing** is how many autosofts the RCC runs for all slaved drones at once (not for a drone running its own).
- **Group command**: one Simple Action orders one, some or all slaved drones; hop between slaved drones without jumping out first.
- **Electronic warfare**: Complex Action, Electronic Warfare + Logic [Data Processing]; the hits are extra noise reduction for the rest of the Combat Turn. A jammer (`gear.md`) turns noise on the enemy.
- **Against a hacker**: Full Matrix Defense (-10 Initiative, +Willpower on Matrix defences), or Reboot Device on the drone under attack: it stays offline until the Combat Turn after this one is over; gliders and autorotating fliers survive it, vectored-thrust drones should land first, ground drones should be slow.
- **Spiders**: a security rigger slaves the RCC to a building's host; inside the host, distance to the host's drones counts as 0. Often paired with a security decker.
- **Rigger programs**: an RCC can run Encryption, Signal Scrub, Toolbox, Virtual Machine, Armor, Biofeedback Filter, Guard, Shell, Sneak and Wrapper (effects in `matrix.md`); copies bought for an RCC do not run on a deck, nor the reverse.

RCC models (Core p. 267), DR / Avail / cost: Scratch-Built Junk 1 / 2R / 1,400¥; Radio Shack Remote Controller 2 / 6R / 8,000¥; Essy Motors DroneMaster 3 / 6R / 16,000¥; CompuForce TaskMaster 4 / 8R / 32,000¥; Maersk Spider 4 / 8R / 34,000¥; Maser Industrial Electronics 5 / 8R / 64,000¥; Vulcan Liegelord 5 / 10R / 66,000¥; Proteus Poseidon 5 / 12R / 68,000¥; Lone Star Remote Commander 6 / 14R / 75,000¥; MCT Drone Web 6 / 16R / 95,000¥; Triox UberMensch 6 / 18R / 140,000¥. Data Processing / Firewall in the same order: 3/2, 3/3, 4/4, 5/4, 4/5, 3/4, 5/6, 5/6, 6/5, 7/6, 8/7.

## Damage to the rigger, dumpshock (Core p. 266, 268-269)

- **Physical damage to a jumped-in vehicle**: the vehicle resists with Body + Armor; then the rigger resists **half the boxes it took, rounded up**, as biofeedback: Willpower + Firewall, Stun in cold-sim, Physical in hot-sim.
- **Matrix damage** to the rigger's persona goes to the first device running it (commlink or RCC), not the vehicle; when cabled straight to the vehicle, the vehicle takes it.
- **Dumped** when the vehicle is destroyed or bricked, the commlink or RCC is destroyed or bricked, or the cable is pulled from either end: **dumpshock** (6S cold-sim, 6P hot-sim; Willpower + Firewall, or Willpower alone if the device was bricked; then -2 dice for 10 - Willpower minutes) and control is lost. A vehicle with a Pilot switches to autopilot when the next Combat Turn begins; until then, or without a Pilot, it is uncontrolled.
- Biofeedback in VR can link-lock a rigger like a decker (`matrix.md`).

## Drones at the Table

**On the sheet**: drones are Gear on the rigger's line, numbers in round brackets, damage after the slash, in this short form:

```
Augmentations: Control rig 1; Datajack
Gear: RCC (Device Rating 4, Data Processing 4, Firewall 3, Noise Reduction 2, Sharing 2); Rotor drone (Handling 4, Speed 4, Body 3, Armor 3, Pilot 2, Sensor 2, autosofts Clearsight 2 and Maneuvering 2, Condition 3/8, Matrix 0/9)
```

The numbers above only show the form; take the real ones from the runner's sheet and the book. The rigger's `Matrix: 0/n` line is the RCC or commlink running the persona.

**In a fight**: a drone or vehicle is kind `drone` with one Condition monitor; a runner's is side `owned` with its owner: `{name:"Rotor drone", kind:"drone", side:"owned", owner:"<the rigger>", monitor:8}`, then fill the boxes it already carries. A vehicle with more than 18 boxes goes in at 18; keep the rest in your notes. It gets its own Initiative score (Pilot x 2 + 4D6, or the rigger's while jumped in); roll autonomous drones yourself with `{count:4, sides:6, modifier:<Pilot x 2>}`. The board shows only the Physical track; keep Matrix damage in your notes. Evasive driving is `score_changes: [{who, by:-10}]`.

**Reaction + Edge** (leaving a suppressed area): pick Reaction and step Edge onto the dice; no limit.

**Rolls**: jumped in or remote, the rigger rolls a Test in the tray: Reaction (or Logic, Intuition) + the skill, the control rig as dice where it applies, hot-sim +1, noise on the modifier; the limit stepped to Handling, Speed, Sensor or Accuracy (+ rig when jumped in). Autonomous drone rolls are yours.

**After the fight**: `end_fight` forgets owned participants, so first write each drone's Condition and Matrix counts back on the Gear line. A wrecked drone stays on the line, marked wrecked, until repaired or struck off.

**Chases** have no board of their own: keep the range and environment in your notes (or as zones), and say them aloud each turn.

## Rulings

- **Weapons fired remotely or jumped in** use Gunnery + Logic (Core p. 183), although the Control Device text says Agility (Core p. 238). A mount worked by hand uses Agility.
- **Drone defence and driving autosoft**: the book names "Pilot + autosoft" for drone defence (Core p. 205) without saying which; use [Model] Maneuvering, the drone's Pilot skill.
- **A drone without the matching autosoft**: it cannot fire a weapon (Core p. 183). For other tests, roll Pilot alone at -1, as defaulting (Core p. 130), and only for skills that may be defaulted.
- **Drone Initiative**: Pilot x 2 with 4D6 in all (Core p. 270 prints 3D6 extra "for a total of 4D6").
- **Armor threshold for vehicles**: Core p. 199 says an attack that does not exceed the Armor does nothing; p. 205 says less than the Armor. Play p. 199: DV must be higher than the Armor to do anything.
- **Drone sensor defence** (breaking a lock) is Pilot + Evasion (the Sensor Defense table, Core p. 184, as the errata fixed it); a drone staying unseen against sensors or Perception is Pilot + Stealth (Core p. 184, 270).
- **Jumping in from AR**: allowed as a Complex Action (Core p. 266), although the action entry asks for VR (Core p. 241): the jump itself takes the rigger into VR.
- **Hot-sim** while jumped in: +1 die, not the decker's +2 (Core p. 266; `matrix.md`).
- **RCC split**: the book says Change Device Mode but cites the Free linked-device action (Core p. 163, 267). A rigger with a DNI link to the RCC (the control rig is one) does it as a Free Action; otherwise Simple.
- **Evasive driving** lasts the rest of the Combat Turn, as Full Defense does (Core p. 191, 205).

## What you track secretly

- Pilot thresholds for odd orders, and drone results the runners cannot see.
- Enemy vehicles' and drones' numbers, autosofts and monitors, and which of them a spider is jumped into.
- Chase ranges between every pair of vehicles that matter, and the environment's next change.
