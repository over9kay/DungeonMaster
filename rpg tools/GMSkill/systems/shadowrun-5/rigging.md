# Shadowrun – rigging, vehicles and drones

Open this when a rigger jumps in, a drone joins a fight, or a chase starts. The booklet covers riggers on RotS p. 52-55 and gear lines on RotS p. 79-80; vehicle tests come from the core (Core p. 199-200). Matrix rules the rigger also lives by (marks, noise, biofeedback, dumpshock) are in `matrix.md`.

## The control rig

An implant with a sim module and a data jack built in (RotS p. 52-53). While **jumped in**, its rating:

- adds that many dice to Vehicle skill tests;
- raises the vehicle's Handling, Speed and Sensor, and the Accuracy of its mounted weapons, by the same (these are limits);
- lowers the threshold of Vehicle tests by the same, to no less than 1.

The booklet describes this on two pages; it is one effect, apply it once. Write it under Augmentations: `Control rig 2`.

A vehicle needs a **rigger interface** to be jumped into. Drones have one; most civilian vehicles need it added; police and military vehicles have it.

## Who is in control

Four ways, highest first (RotS p. 52): **jumped in**, **remote** (Control Device), **manual** (hands on the controls), **autopilot** (needs a Pilot rating). One at a time. A higher way overrides a lower one; after that, equal or lower ways are locked out until the pass after the controller lets go.

### Jumped in

- Needs a control rig, ownership of or 3 marks on the vehicle, and a rigger interface (RotS p. 53). Without ownership it is the Jump Into Rigged Device action: Electronic Warfare + Logic [Data Processing] v. Willpower + Firewall. Only one rigger at a time.
- Cost: Complex from AR, Simple if already in VR; Simple from the body when cabled straight to the vehicle or RCC.
- The rigger is in VR: body limp, icon merged with the vehicle's.
- **Cold-sim**: Data Processing + Intuition + 3D6 initiative, biofeedback is Stun.
- **Hot-sim**: Data Processing + Intuition + 4D6, +1 die on Matrix, Vehicle, Gunnery and Sensor tests, biofeedback is Physical (the ruling on hot-sim is in `matrix.md`).
- While a rigger is jumped in, hackers can target only the rigger's persona and device, not the drone (RotS p. 55).
- **Jumping out** is Switch Interface Mode. With an RCC the rigger can hop straight to another slaved drone instead.

### Remote

The Control Device action from a commlink or RCC (RotS p. 46): marks or ownership, the task's own skill + attribute, limit no higher than Data Processing, no control-rig bonus. A drone weapon fired this way rolls Gunnery + Logic [Accuracy] (Core p. 183).

**Noise** hits wireless rigging like any Matrix action; a cable removes it (RotS p. 53).

### Autonomous: Pilot and autopilot

- A drone's **Device Rating equals its Pilot**, and so do all its Matrix attributes (RotS p. 55).
- The Pilot rating stands in for every Mental attribute and skill the drone needs, and for Reaction when no one drives (RotS p. 79).
- **Odd orders**: for a new, confusing or complex order, roll Pilot x 2 against a threshold you set, in secret. On a failure it keeps doing what it did, or stops and asks.
- **Perception**: Pilot x 2 [Sensor]; jumped in, the rigger's Perception + Intuition [Sensor].
- **Initiative**: Pilot x 2 + 3D6; jumped in, the rigger's VR initiative.
- **Ruling, autonomous attacks and driving**: the booklet gives none. Roll Pilot x 2 [Accuracy] to shoot and Pilot x 2 [Handling] to manoeuvre or dodge. Autosofts (Core p. 269) are beyond starter depth.

## Vehicle tests

- Ordinary driving needs no test (Core p. 199). In danger roll **Vehicle skill + Reaction [Handling]**, or [Speed] when raw speed decides.
- Threshold: 1 easy, 2 average, 3 hard, 4 or more extreme, plus terrain (Core p. 199-200). Jumped in, minus the control rig rating, to no less than 1.
- Skills: Pilot Ground Craft, Pilot Watercraft, Pilot Aircraft (all Reaction), Gunnery for mounted weapons (RotS p. 22).
- **Vehicle numbers** (RotS p. 79): Handling and Speed are limits (a slash means on-road/off-road); Acceleration is range bands per Combat Turn; Body + Armor resist damage; Pilot is the autopilot's brain; Sensor limits its Perception.
- **Shooting from a vehicle** (Core p. 183): a mount worked by hand (a door gun, a pintle) is Gunnery + Agility [Accuracy]; jumped in or by remote it is Gunnery + Logic [Accuracy], the rig raising Accuracy when jumped in. **Ruling**: the Control Device text (RotS p. 46; Core p. 238) says Agility; we play the vehicle rule, Logic. Handheld weapons fired from a moving vehicle take -2 (Core p. 176). Defenders inside a moving vehicle get +3 on defence.
- **Defending a vehicle** (our ruling, not in the booklet): the driver's Vehicle skill + Reaction [Handling]; autonomous, Pilot x 2 [Handling].
- **Damage**: Body + Armor; vehicles and drones ignore Stun (electrical damage is Physical); an attack whose modified DV does not exceed the Armor does nothing.

## The Rigger Command Console (RCC)

A briefcase commlink built for drones (RotS p. 54). It has DR, Data Processing and Firewall and cannot be reconfigured.

- It slaves up to **DR x 3** drones. A mark on a slaved drone is a mark on the RCC too.
- One Simple action gives an order to one, some or all; each drone then acts in its own Action Phase.
- **Data Processing** sets the rigger's VR initiative and limits all command tests. **Firewall** guards the whole network.
- **Slaved defence**: each part of a drone's defence uses the better of its own or the master's number (the rigger's Willpower for the drone's DR, the RCC's Firewall for the drone's). No help against a hacker cabled to the drone.
- **Noise Reduction** (set at boot) takes noise off slaved drones. Complex action Electronic Warfare + Logic [Data Processing]: the hits are extra noise reduction for the rest of the Combat Turn. The RCC's Sharing rating is not explained in the booklet: ignore it at starter depth.
- **Against a hacker**: Full Matrix Defense, or reboot the drone under attack. A rebooted drone is offline until the end of the next Combat Turn; land fliers first.
- **Spider**: an RCC slaved to a building's host; inside it, distance to the host's drones counts as 0.

## Condition monitors

- **Vehicle**: 12 + Body/2 rounded up. **Drone**: 6 + Body/2 rounded up (Core p. 199; the booklet's sign there is unreadable).
- A drone has **two** tracks: that Physical one and a Matrix monitor of 8 + DR/2 rounded up (RotS p. 55). Either one full ends it: wrecked or bricked.
- **Repair**: physical damage with the build-and-repair skills (RotS p. 22); Matrix damage as in `matrix.md`.

## Damage to the rigger and dumpshock

- When a **jumped-in** vehicle takes Physical damage, the vehicle resists with Body + Armor, then the rigger resists **half the boxes it took, rounded up**, as biofeedback: Willpower + Firewall, Stun in cold-sim, Physical in hot-sim (RotS p. 53).
- **Matrix damage** goes to the device running the persona (commlink or RCC), not the vehicle; cabled straight to the vehicle, the vehicle takes it.
- **Dumped** (RotS p. 55) when the vehicle is destroyed or bricked, the commlink or RCC is destroyed or bricked, or the cable is pulled: dumpshock 6S (cold-sim) or 6P (hot-sim), resisted with Willpower + Firewall, and control is lost. A vehicle with a Pilot takes over on autopilot once the next Combat Turn begins; one without drifts uncontrolled.
- Biofeedback in VR can link-lock a rigger as it can a decker (`matrix.md`).

## Drones at the Table

**On the sheet.** Drones are the rigger's gear: write each on the runner's Gear line with its numbers in round brackets, and its damage after the slash, in our own short form:

```
Augmentations: Control rig 1; Datajack
Gear: RCC (Device Rating 4, Data Processing 4, Firewall 3); Rotor drone (Pilot 2, Body 3, Armor 3, Sensor 2, Condition 3/8, Matrix 0/9); Spy drone (Pilot 2, Body 1, Armor 1, Sensor 3, Condition 0/7, Matrix 0/9)
```

The numbers above are made up to show the form; take the real ones from the runner's sheet. The rigger's own Matrix line (`Matrix: 0/10`) is the RCC or commlink running the persona.

**In a fight.** A drone is a participant the rigger owns, kind `drone`, side `owned`, its Condition monitor sized from the sheet: `{name: "Rotor drone", kind: "drone", side: "owned", owner: "<the rigger>", monitor: 8}`. Then fill the boxes it already carries. It gets its own Initiative score (Pilot x 2 + 3D6, or the rigger's while jumped in). The board shows its Physical track only; keep its Matrix damage in your notes during the fight.

**After the fight.** The board forgets owned participants with `end_fight`. Before ending it, write each drone's Condition and Matrix counts back onto the runner's Gear line. A wrecked drone stays on the line marked wrecked until it is repaired or struck off.

The drone rolls with the rigger's Test roll when jumped in or remote (the rigger's own skill + attribute). Autonomous drone rolls are yours: roll Pilot x 2 dice for them.

## What you track secretly

- Pilot thresholds for odd orders, and drone results the runners cannot see.
- Enemy vehicles' and drones' numbers and monitors, and which of them a spider is jumped into.
