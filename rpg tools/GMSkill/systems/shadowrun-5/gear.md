# Shadowrun – gear

Open this when an item comes into play. The pack holds no price or stat tables: the item numbers are in the owner's books (RotS p.64-85, the core book's gear chapter). When an item enters play and the book is at hand, look its line up there and write the numbers into the runner's sheet in round brackets; when the book is not at hand, give the item numbers that fit its kind, say they are your ruling, and correct them later. Write each item once, on the list it belongs to (`characters.md`).

## Reading a weapon line (RotS p.65)

| Number | What it does in play |
|---|---|
| **Acc** (Accuracy) | the attack's limit: the roll keeps no more hits than this. `5 (7)` is without and with the built-in accessory (usually a smartgun used with a smartlink). |
| **DV** (Damage Value) | base boxes on a hit, before net hits are added. `P` Physical, `S` Stun; `(e)` electrical, `(f)` flechette. Melee often reads `(STR + n)P`: write it out with the runner's Strength. |
| **AP** (Armor Penetration) | added to the target's Armor for the soak: `-2` takes two off. `-` means none. |
| **Mode** | SS single shot, SA semi-auto, BF burst, FA full auto. Several modes: the runner can switch. What each mode does is in `combat.md`. |
| **RC** (Recoil Compensation) | cancels that much recoil penalty (RotS p.33). In brackets: only with all built-in accessories deployed. |
| **Ammo** | rounds, then how it loads: (c) clip, (d) drum, (m) internal magazine, (b) break action, (cy) cylinder, (ml) muzzle-loader, (belt). |
| **Reach** | melee length; the longer weapon has the edge (`combat.md`). |
| **Blast** | grenades and explosives: DV lost per metre from the centre. |

Written on the sheet: `Heavy pistol (Acc 4 (6), DV 7P, AP -1, SA, 12 rounds)`. Leave out what the weapon does not have.

**Which skill**: Pistols for hold-outs, light and heavy pistols and tasers; Automatics for machine pistols, SMGs and assault rifles; Longarms for shotguns and sniper rifles; Heavy Weapons for machine guns and grenade launchers; Throwing Weapons for thrown grenades; Blades, Clubs, Unarmed Combat for melee (knucks are Unarmed); Exotic Ranged Weapon for the odd ones (RotS p.64-67).

**Electrical** weapons (tasers, stun batons): AP -5, and on a hit the target is at -1 die to everything, defence included, for a Combat Turn and loses 5 from the Initiative Score at once (RotS p.64). A stun baton holds 10 charges.

**Accessories** in short (RotS p.67-68): a firearm has up to three mounts (top, barrel, underbarrel; pistols and SMGs only top and barrel, hold-outs none); built-in ones take no mount. Laser sight +1 Accuracy; smartgun with smartlink +2 Accuracy (the two do not stack), plus changing mode and ejecting the clip by thought; a smartgun needs a smartlink in glasses, goggles or cybereyes. Silencer: -4 to Perception to notice the shot (not on revolvers or shotguns). Gas vent: RC equal to its rating; shock pad RC 1.

**Ammunition** (RotS p.68): each type adds its own DV and AP change to the gun's. Gel rounds do Stun. Explosive rounds can wreck the gun on a critical glitch. An injection dart delivers its dose only with 1 net hit on an unarmored target, 3 on an armored one.

**Grenades** (RotS p.68-69): thrown at a spot, with the core's threshold and scatter as the ruling (`combat.md`); the booklet's simpler way is a variant there. A flash-pak puts -4 on attacks by anyone looking at it. **Explosives**: DV from the rating, the Demolitions hits and the amount used; contact charges halve the armor (RotS p.69).

## Armor (RotS p.69-70)

One **Armor** rating, added to the soak pool (Body + Armor). A helmet or shield shows `+n` and adds to the main piece; worn armor does not otherwise stack (the best piece counts). Worn armor has Capacity equal to its rating for mods; Nonconductivity adds its rating against electrical attacks and stops their side effect. Bone lacing, orthoskin and cyberlimb armor stack with worn armor. Sheet: `Armor jacket (12)`, `Helmet (+2)`.

## Augmentations (RotS p.74-79)

- **Essence**: what the implant costs. Take it off the runner's Essence; a magician loses Magic for every point or part of a point lost (RotS p.56). Lost Essence never returns.
- **Capacity**: slots in a cybereye, cyberlimb or similar. An item in brackets `[2]` uses that much Capacity instead of Essence when it goes into such a host; only one of the two costs applies.
- **Rating**: `Rating x n` means the cost scales with the chosen rating.
- **Grade**: standard, alphaware (less Essence, more nuyen) or used; add-ons have the host's grade.
- **Effects**: most boosts add their rating to one attribute; wired reflexes and the synaptic booster give +1 Reaction and +1 Initiative die per rating. Boosts to the same attribute or to Initiative do not combine. Damage compensators ignore their rating in boxes for the wound modifier. A control rig: `rigging.md`. A full cyberlimb: own Strength and Agility (3 to start), +1 Physical box.
- Sheet: `Wired reflexes 1; Cybereyes 2 (low-light, smartlink)`. Write the raised attributes on the Attributes line and recompute Initiative, limits and boxes.

## Commlinks, decks, consoles (RotS p.70-71)

- **Device Rating** (DR): the overall quality of an electronic item. Every device has DR, Data Processing and Firewall; on a commlink all three equal its DR. Matrix boxes = 8 + DR / 2, rounded up; it resists Matrix damage with DR + Firewall (RotS p.43-44).
- **Cyberdeck**: DR, an **array** of four numbers the decker assigns to Attack, Sleaze, Data Processing and Firewall when booting (may swap two later), and **Programs**, how many run at once (RotS p.70-71). Sheet: `Cyberdeck (Device Rating 4, array 6 5 5 4, programs 4)`. Which array value limits which action: `matrix.md`.
- **Rigger command console**: DR, Data Processing, Firewall; slaves up to 3 x DR drones (RotS p.54). Details: `rigging.md`.
- **Programs** each give a small fixed edge (+1 to one Matrix attribute, +2 dice on one defence); hacking programs are illegal. Datasofts and mapsofts +1 to the matching limit. Skillsofts stand in for a skill (no Edge with them) and need a skilljack, activesofts also skillwires (RotS p.71-72).

## Vehicles and drones (RotS p.79-80)

| Number | Use |
|---|---|
| **Handling** | limit for manoeuvring tests (`on/off-road`) |
| **Speed** | limit for raw-speed tests |
| **Acceleration** | range categories it can move per Combat Turn |
| **Body**, **Armor** | its soak pool; an attack whose DV after AP does not beat the Armor does nothing |
| **Pilot** | stands in for the Mental attributes and Reaction when no one drives; a drone's DR equals its Pilot |
| **Sensor** | limit for its Perception tests |
| **Seats** | how many it carries |

Boxes: vehicle 12 + Body / 2, drone 6 + Body / 2, rounded up; no Stun, electrical counts as Physical. Weapon mounts: Body / 3, rounded down. A rigger interface lets a rigger jump in. Sheet entry in Gear: `Van (Handling 3, Speed 3, Body 14, Armor 8, Pilot 2, Sensor 2, rigger interface)`. Fighting them on the board: `rigging.md`.

## Other gear (RotS p.72-74)

- **Fake SIN and licences**: each has a rating, tested against whatever checks it; a licence belongs to one SIN. Every use leaves a trail. Runners have no real SIN unless they took SINner.
- **Tools**: bought for one skill, as a kit (carried), a shop (a van) or a facility (a building).
- **Vision and audio enhancements** add their rating to the limit of matching Perception tests; seeing AR needs an image link.
- **Medkit**: its rating adds to the First Aid dice and to its limit (`combat.md`); restock after that many uses. **Patches**: stim (holds off Stun, then it hits), tranq (Stun equal to its rating, resisted with Body), trauma (lets a dying runner roll Body to stabilise).
- **Drugs**: an effect, a duration, then a crash.

## Buying gear

- **Availability**: a number, plus `R` (Restricted: needs a licence or the black market) or `F` (Forbidden: crime to own). No letter is legal (RotS p.65). The core book has the Availability test and delivery times; at starter depth, rule by the number: legal and low comes from a shop the same day, Restricted takes a contact and a day or two, Forbidden or high takes a contact, a favor and time, and maybe a run.
- **Through a contact** (swag, RotS p.86): the contact finds a seller with an Extended Etiquette + Charisma [Social] test (10, 6 hours); the price is talked out or settled by an opposed Negotiation + Charisma test, each net hit moving it 5% toward the winner.
- **Price**: the book's cost is the base; the black market and local shortages move it (RotS p.65). Take nuyen off the sheet when the deal is made.
- **Selling** loot goes the same way, usually at a fraction of the price; hot goods fetch less.
- At creation only standard, alphaware or used implants (RotS p.74-75). Between runs, new implants also need a street doc or clinic and recovery time.
- A Mr. Johnson may supply job gear; it is lent, not given (`adventures.md`).
