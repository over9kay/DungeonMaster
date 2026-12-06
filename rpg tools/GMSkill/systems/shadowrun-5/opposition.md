# Shadowrun – opposition

Make only what the scene needs. Most opposition is grunts: a shared stat line, a Professional Rating and a head count. A few named NPCs get a full sheet in your notes. This file holds the core book's way of building them (Core p.378-407), compact sample lines from the core, critters, and the security the runners must beat (Core p.351-361). Toxins and drugs are in `hazards.md`; spirits in `magic.md`; IC and spiders in `matrix.md`; drones in `rigging.md`.

Optional: see options-runandgun.md / options-runfaster.md.

## Professional Rating (Core p.378-381)

Professional Rating (PR) measures a group's training, experience and nerve, from 0 to 6. PR is also added as extra dice when grunts resist Social tests (Core p.379), and it sets their Group Edge.

| PR | They are | They break when |
|---|---|---|
| 0 | untrained: thugs, wage slaves, crowds | one of them goes down: they all run |
| 1-2 | semi-trained: gangers, rent-a-cops | more than a quarter of the group is out: they retreat |
| 3-4 | trained: police, corporate security, organised crime | more than half is out: they withdraw in order |
| 5-6 | elite: the best corp teams, special forces | they do not break; they follow orders |

Breaking is a retreat, a surrender or a call for backup, not a free kill.

## Grunts (Core p.378-380)

Grunts are the nameless: guards, gangers, the response team. Run them as groups that share one stat line. A group may hold one or two specialists, such as a rifleman or a street witch.

- **Group Initiative**: one Initiative roll for the whole group. A grunt whose wounds change their score drops out of the shared score and acts on their own.
- **One Condition Monitor** for Physical and Stun alike: 8 + half of Body or Willpower, whichever is higher, rounded up. Full means out of the fight. Grunts have no overflow.
- Wound modifiers apply as for runners: -1 for every full 3 boxes. You apply them by hand.
- **Alive or dead**: if the last hit was Stun, or Physical that did fewer boxes than the grunt's Body, the grunt lives. A last Physical hit of more boxes than their Body means dead.
- **Group Edge** = PR, one pool for the whole group. Spend it at critical moments. It refreshes no faster than the runners' Edge.
- **Metatype grunts** (Core p.380): start from the human line and add these changes. Racial traits (a troll's Reach +1, thermographic or low-light vision) come on top, as for runners (`characters.md`).

| Metatype | B | A | R | S | W | L | I | C | Edge | Init | Armor |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Dwarf | +2 | | -1 | +2 | +1 | | | | -1 | -1 | |
| Elf | | +1 | | | | | | +2 | -1 | | |
| Ork | +3 | | | +2 | | -1 | | -1 | -1 | | |
| Troll | +4 | -1 | | +4 | | -1 | -1 | -2 | -1 | | +1 |

- **Playing grunts**: they are not idiots. They take cover, wait for a clear shot, flank and call for help. Low-PR grunts posture and fire wild; high-PR grunts move in pairs and use grenades.

### Lieutenants (Core p.380-381)

- Their attributes total at least 4 more than a grunt's, and their active skills at least 4 more.
- They roll their own Initiative and win ties with their own group.
- They have one monitor, like a grunt, and use the group's Group Edge.
- A lieutenant with Leadership can raise the group's PR by 1 (and its Group Edge with it), as long as they are up.
- A team has one lieutenant at most, and not every team needs one. To build an elite squad, you may give it several.

### Mowing them down (Core p.379)

For a big fight against weak opposition, or to keep a fight quick:

- Any wound drops a grunt.
- Every test against grunts is unopposed: they do not roll to defend against attacks or resist spells.
- Any hit on a runner's Sneaking test means the grunts are surprised. A grunt ambush always fails.

This suits PR 0-2. Use the full rules for PR 3 and up.

## Sample grunts (Core p.381-384)

Each line is the core's grunt, in pools ready to roll. Read it as: Initiative; monitor; Armor; Defense (Reaction + Intuition); Soak (Body + Armor, before AP); attack pools as dice [limit], DV, AP; other pools. Limits are Physical / Mental / Social.

**PR 0, thugs and mouth-breathers.** B3 A3 R3 S3 W3 L2 I3 C2.
- Init 6 + 1D6; monitor 10; Armor 0; Defense 6; Soak 3. Limits 4 / 4 / 5.
- Club 6 [4], 6P. Knife 6 [5], 4P, AP -1. Unarmed 6 [4], 3S. Intimidation 5.
- Lieutenant: B3 A4 R3 S4 W3 L3 I3 C3. Init 6 + 1D6. Limits 5 / 4 / 5. Club 8 [4], 7P. Colt America L36 7 [7], 7P, SA. Intimidation 8.

**PR 1, street gangers.** B4 A4 R3 S4 W3 L2 I3 C3. Toughness (+1 die to soak).
- Init 6 + 1D6; monitor 10; armor vest 9; Defense 6; Soak 14. Limits 5 / 3 / 4.
- Browning Ultra-Power 8 [5 (6)], 8P, AP -1, SA. Knife 8 [5], 5P, AP -1. Unarmed 7 [5], 4S.
- Intimidation 7; Etiquette (street) 8. Each carries one dose of cram or jazz (`hazards.md`).
- Lieutenant: B4 A4 R4 S4 W4 L3 I4 C4, Essence 5.7. Init 8 + 1D6. Armor jacket 12, Soak 17. Limits 6 / 4 / 5. Retractable spur 9 [6], 7P, AP -2. Leadership 1.

**PR 2, corporate security.** B4 A4 R4 S3 W3 L2 I3 C3.
- Init 7 + 1D6; monitor 10; armor jacket 12; Defense 7; Soak 16. Limits 5 / 4 / 5.
- Colt Cobra TZ-120 7 [4 (5)], 7P, SA/BF/FA, RC 2 (3). Fichetti Security 600 8 [6 (7)], 7P, SA. Stun baton (no Clubs: defaults at Agility 4 - 1 = 3) [4], 9S(e), AP -5. Unarmed 7 [5], 3S.
- Perception 5; Running 7; Etiquette 6.
- Lieutenant, wagemage (hermetic, Magic 3): B3 A4 R4 S3 W4 L4 I4 C3. Init 8 + 1D6, astral 8 + 2D6. Limits 5 / 6 / 6. Spellcasting 7 [Force], with a combat spell focus Force 2 for +2 dice on combat spells. Drain 8 (Logic + Willpower). Counterspelling 7. Summoning 6. Spells: Detect Life, Light, Physical Barrier, Powerbolt, Silence, Stunball. Wears mage sight goggles.

**PR 3, police (Lone Star or Knight Errant patrol).** B4 A3 R4 S3 W3 L2 I3 C3.
- Init 7 + 1D6; monitor 10; armor jacket 12; Defense 7; Soak 16. Limits 5 / 4 / 5.
- Ares Predator V 7 [7] (smartlink sunglasses; wireless +1 die), 8P, AP -1, SA. Defiance EX Shocker 7 [4], 9S(e), AP -5. Stun baton 6 [4], 9S(e), AP -5. Unarmed 7 [5], 3S.
- Perception 6; Running 6; Law Enforcement 6; Local Crime 6. Two doses of jazz.
- Lieutenant, street cop: B4 A4 R4 (6) S3 W4 L3 I5 C4, Essence 5.1 (cybereyes 2, reaction enhancers 2). Init 11 + 1D6. Pistols 10; Close Combat skills 10; Automatics 8; Perception 10; Intimidation 8; Leadership 9.

**PR 4, organised crime (Mafia, Yakuza, Triad muscle).** B4 A5 R4 S4 W4 L3 I4 C3. Toughness.
- Init 8 + 1D6; monitor 10; lined coat 9; Defense 8; Soak 14. Limits 5 / 5 / 6 (the book prints Physical 5, though its attributes give 6).
- Ceska Black Scorpion 10 [5], 6P, SA/BF, RC (1). Pistols 9. Knife or sword 10 [5 or 6], 5P AP -1 or 7P AP -2. Unarmed 11 [6], 4S.
- Intimidation 9; Perception 6.
- Lieutenant, technomancer: B3 A3 R4 S3 W5 L5 I5 C4, Resonance 5. Init 9 + 1D6. Cybercombat 11; Computer 10; Software 11; Compiling 12 and Registering 12 (sprites, Core p.254); Decompiling 11; Leadership 8. Matrix play: `matrix.md`.

**PR 5, elite corporate security (Red Samurai class).** B6 A5 (7) R5 (7) S4 (6) W4 L4 I5 C3, Essence 1.9 (cybereyes 2, muscle augmentation 2, muscle toner 2, wired reflexes 2).
- Init 12 + 3D6; monitor 11; full body armor and helmet 18 (chemical seal); Defense 12; Soak 24. Limits 9 / 6 / 4.
- Ares Alpha 16 [7], 11P, AP -2, SA/BF/FA, RC 2; its grenade launcher 16 [6]. Ares Predator V 16 [7], 8P, AP -1. Unarmed 14 [9], 6S.
- Perception 11; Sneaking 13; Athletics skills 13; Etiquette (corporate) 11.
- Lieutenant, decker: B5 A6 (9) R5 (7) S4 (7) W5 L5 I5 C4, Essence 1.3. Shiawase Cyber-5. Leadership 10.

**PR 6, special forces.** B6 A6 (9) R5 (8) S5 (8) W5 L4 I6 C4, Essence 2.3.
- Init 14 + 4D6; monitor 11; armor 18; Defense 14; Soak 24. Limits 10 / 7 / 6.
- HK-227 with APDS 18 [7], 7P, AP -4, SA/BF/FA. Close combat 17 [10], 8S unarmed. Smoke and thermal smoke grenades; grapple gun.
- Perception 13; Sneaking 15; Athletics skills 16 (19 when augmented); Demolitions 11.
- Lieutenant, combat adept (initiate grade 2): B6 A6 (9) R6 (9) S5 (8) W5 L5 I6 C5. Init 15 + 4D6. Improved Reflexes 3, Improved Agility 3, Improved Ability (Automatics) 3, a qi focus, and a sword weapon focus Force 2 (11P, AP -2).

For metatypes, add the Core p.380 changes. Raise or lower a whole line by +-1 on each pool to fine-tune.

## Named NPCs and prime runners (Core p.385-386)

Named NPCs are the fixer who sold the runners out, the corp's own shadowrunner, the gang's boss, the mage on the roof.

- A full sheet like a runner, in your notes. Build it one of three ways (Core p.341-342): full build (priorities and Karma, as a runner); story build (pick what the story needs); improvised (copy the closest runner's pools, adjusted up or down a little).
- Two monitors, Physical (8 + Body / 2) and Stun (8 + Willpower / 2), rounded up, and overflow equal to Body.
- Their own Edge, spent as runners spend it. Regained as runners regain it.
- **Prime runners** (Core p.385): enemies built with the priority system and given Karma by how they compare with the runners:

| Level | Priorities | Karma beyond creation |
|---|---|---|
| Inferior | one step lower in each column | 80% of the runners' average earned Karma |
| Equal | as the runners | 100% |
| Superior | as the runners | 125% |
| Superhuman | as the runners | 200% |

- **Hand of God** (Core p.386): once, a key NPC who would die may burn all their remaining Edge to survive, wounded or captured, with a lasting scar or change.
- Make one named NPC the face of the opposition, and let them leave before the end if the story has more to give. A named NPC who escapes comes back with a grudge.

## Two pack NPCs

These two are this pack's own, built for common scenes.

**Security rigger (named)**, Edge 2, jumped in from a van one block away.
- Hot-sim, jumped in: Init 10 + 4D6. Physical 10, Stun 10.
- Gunnery 5 + Logic 4 = 9 dice through the drone she rides, with her control rig 2 adding to the vehicle tests (`rigging.md`).
- She drives the drone she is in. The others act on their own Pilot and autosofts.
- Two GM-Nissan Dobermans (Core p.466): Handling 5, Speed 3, Accel 1, Body 4, Armor 4, Pilot 3, Sensor 3; monitor 8; one standard mount with an SMG (Acc 5, DV 7P, AP -, SA/BF, 30 rounds). Autosofts: Targeting (SMG) 3, Maneuvering 3, Clearsight 3. Autonomous attack: Pilot 3 + Targeting 3 = 6 dice [Accuracy 5]; defence Pilot 3 + Maneuvering 3 [Handling 5] (`rigging.md`).

**Corp combat mage (named)**, hermetic, Magic 5, Edge 3, armored coat (Armor 9).
- Init 9 + 1D6. Physical 10, Stun 10. Defense 9. Soak 12.
- Spellcasting 10 [Force]. Drain 9 (Logic + Willpower). Counterspelling 9, covering allies in line of sight.
- Spells: a direct combat spell, a stunning area spell, a detection spell (`magic.md`).
- Summons a Force 4 fire spirit (`magic.md`) when given a Complex Action, fights from behind the grunts, and leaves once the spirit is gone.

## Critters (Core p.392-407)

- Critters roll attribute + skill like anyone and default like anyone. A non-sapient critter without the skill is unaware of the task; a sapient one defaults normally.
- You may move any critter's attributes by up to 3 to make a weaker or stronger one.
- A pack of critters runs as grunts: shared Initiative, PR by their training (pack ruling: trained guard animals about PR 3, wild ones PR 1-2).
- **Movement** `x2/x8/+4`: walking multiplier, running multiplier, metres added per hit on a Sprint (Core p.393).
- Unarmed critters without a Natural Weapon deal (STR)S.
- Most flee when hurt; predators cornered fight to the death. Trained guard critters attack on command.

### Critter powers (Core p.394-401)

Type (P physical, M mana), action, range, duration are in the book; the effect in play is below.

- **Accident**: Magic + Willpower vs the target's Reaction + Intuition. A win turns the target's next action into a glitch; 4+ net hits, a critical glitch. Up to Magic targets.
- **Animal Control**: controls ordinary animals of its kind: up to Charisma x 5 small ones or Charisma large ones. Not sapient beings.
- **Armor**: adds its rating to the critter's Armor; stacks with worn armor.
- **Astral Form**: lives in astral space; materializes with Materialization.
- **Binding**: a target touched is stuck to the critter. Breaking free: a Complex Action, Strength + Body vs the critter's Magic + Willpower.
- **Compulsion**: Magic + Charisma vs Willpower + Logic. The target must do the one thing the power names.
- **Concealment**: hides itself or up to Magic others (or x 5 small things). -Magic dice to Perception against them.
- **Confusion**: Magic + Willpower vs Willpower + Logic. Each net hit is -1 die on the target's tests while it lasts.
- **Corrosive Spit**: Exotic Ranged Weapon + Agility, range Body in metres. Acid damage (Magic x 2)P, AP -Magic (acid effects, Core p.170).
- **Dual Natured**: present in both worlds at once. Can be hit by astral and physical attacks, and sees astral space all the time.
- **Elemental Attack**: Exotic Ranged Weapon + Agility, range Magic in metres. DV (Magic x 2)P, AP -Magic, plus the element's effect (fire, cold, electricity, acid; Core p.170-171).
- **Energy Aura**: its melee attacks deal +Magic DV with AP -Magic and the element's effect. Anyone who touches it resists Magic x 2 damage of that element.
- **Engulf**: a melee attack. The victim is held and takes Magic x 2 DV, AP -Magic, each of the critter's Action Phases. Breaking out: Strength + Body vs Magic + Body.
- **Enhanced Senses**: +2 dice and +1 limit on Perception with that sense, or a sense humans lack (sonar, smell tracking).
- **Essence Drain**: only on a sapient physical being who is willing or subdued (held, paralysed, controlled) and feels a strong emotion aimed at the critter (passion, rage, terror). Each point of Essence taken is an extended Charisma + Magic test (threshold 10 - the victim's current Essence, 1 minute); the critter gains it.
- **Fear**: Willpower + Magic vs Willpower + Logic. The target flees for 1 Combat Turn per net hit, and must pass Willpower + Logic (threshold = those net hits) to face it again.
- **Guard**: prevents accidents for those it protects; counters Accident.
- **Hardened Armor**: an attack whose DV, after AP, is lower than this armor does nothing (an equal DV gets through: see the ruling in `magic.md`). A bigger attack is soaked with Body + the armor as usual, and half the armor (rounded up) counts as automatic hits.
- **Immunity**: against one damage type. Against Normal Weapons (ordinary bullets and blades) it works as Hardened Armor equal to Essence x 2. Spells, foci, other critter powers and weapons that exploit an Allergy ignore it.
- **Infection**: when the critter's Essence Drain brings a victim to 0 Essence, roll Magic + Charisma vs the victim's Body + Willpower. A win infects them: a coma, then 24 hours later they rise as a new infected critter of their kind with 1 Essence and a desperate hunger. A runner who turns becomes an NPC.
- **Influence**: Magic + Charisma vs Willpower + Logic. Plants a suggestion that the target follows as if it were their own idea.
- **Innate Spell**: casts one named spell from the magicians' list, as a normal casting; the critter needs the Spellcasting skill (`magic.md`). Magicians can counterspell it. It causes Drain as usual, with Intuition or Charisma (your choice) as the drain attribute, and sustaining it costs -2 dice.
- **Materialization**: an astral being takes physical form, with Immunity to Normal Weapons.
- **Mimicry**: copies voices and sounds. A listener sees through it with a Perception test whose threshold is the critter's hits on Charisma + Magic.
- **Mist Form**: turns to mist. Gains Immunity to Normal Weapons, can pass through any crack, moves 5 m per Combat Turn, and can neither attack nor use other powers.
- **Movement**: changes a target's movement multiplier by up to the critter's Magic, up or down.
- **Mystic Armor**: like Armor, but only against attacks on the astral plane.
- **Natural Weapon**: claws, bite, horns. Uses Unarmed Combat with the DV and AP in the line. An Auto action; no extra cost.
- **Noxious Breath**: a toxin breathed in a cone of Body metres; Power = Magic (`hazards.md`).
- **Paralyzing Howl**: everyone who can hear within Magic x 15 metres resists Magic + Charisma with Intuition + Willpower (sound dampers add dice). Each net hit: -1 Reaction and -1 Agility for Magic + net hits Combat Turns. A victim brought to 0 in either is paralysed for that many minutes; lost points come back one a minute.
- **Paralyzing Touch**: Magic + Agility vs Intuition + Willpower, on touch; it works automatically on an unaware target. Paralysis as above.
- **Petrification**: a Complex Action at line of sight, sustained. Magic + Willpower vs Intuition + Willpower. Each net hit takes 1 from both Agility and Reaction; at 0 the victim is stone (a barrier with Armor Magic x 2) while the critter sustains it.
- **Psychokinesis**: moves objects at a distance like the Magic Fingers spell, Magic as Force.
- **Regeneration**: at the end of each Combat Turn, roll Magic + Body and add Body to the hits; heal that many boxes, overflow first, then Physical, then Stun. Make the overflow check for death after the test, not before. Damage to the head or spine, from foci, spells, drain or a substance it is vulnerable to does not regenerate (damage from an Allergy does, but not while the allergen still touches it).
- **Sapience**: thinks like a person: uses skills, plans and talks.
- **Search**: Magic + Intuition, extended (threshold 5; +1 per km if the target is over a kilometre away, +5 for a nonliving thing or place; 10 minutes), to find a person or thing the critter has seen.
- **Venom**: a bite or sting delivers a toxin: injection vector, speed 1 Combat Turn, Power = Magic, Physical damage (`hazards.md`).
- **Weather Control**: shifts the local weather: Magic + Willpower, extended (10, 30 minutes).
- **Sustaining**: a critter can keep at most Magic powers running at once.

### Critter weaknesses (Core p.401-402)

- **Allergy**: as the Allergy quality (Core p.78). While exposed: mild -2 dice on Physical tests; moderate -4 on Physical tests; severe -4 on all tests and 1 unresisted box of Physical damage per minute of contact. Against an attack made with the allergen, -1 die on the resistance test per step of severity (mild 1, moderate 2, and so on).
- **Dietary Requirement**: must eat the named thing or weaken.
- **Essence Loss**: loses 1 Essence each lunar month and must drain more; each use of a power that is not Auto brings the next loss one week closer. At 0 Essence it dies in Body + Willpower days.
- **Induced Dormancy**: falls dormant under the named condition (no air, a stake).
- **Reduced Senses**: blind, deaf or the like; tests with that sense fail or take a big penalty.
- **Uneducated**: as the quality.
- **Vulnerability**: to a substance: attacks with it get +3 DV and ignore Immunity, and that damage heals only naturally (no Regeneration, no healing magic). To a condition (a basilisk's own gaze): -3 dice to resist it.

### Critter lines (Core p.402-407)

Attributes (B A R S W L I C Edge Essence, Magic); Init; Move; Physical/Stun monitor; limits P/M/S; Armor; skills; powers; weaknesses.

- **Dog** (guard breed), p.402: 4 3 4 4 3 2 4 3, Edge 3, Ess 6. Init 8 + 1D6. Move x2/x8/+4. Monitor 10/10. Limits 6/4/5. Armor 0. Unarmed 5 (bite (STR+1)P), Perception (smell) 5 (+2), Running 5, Tracking 6, Intimidation 4. Enhanced Senses (hearing, smell).
- **Great cat**, p.402: 6 5 4 5 3 2 4 3, Edge 3, Ess 6. Init 8 + 2D6. Move x2/x6/+4. Monitor 11/10. Limits 7/4/5. Unarmed 7 (claws (STR+3)P, AP -1), Perception 5, Sneaking 6, Running 5, Tracking 4.
- **Wolf**, p.403: 6 3 5 5 3 2 4 3, Edge 3, Ess 6. Init 9 + 2D6. Move x2/x8/+4. Monitor as printed 10/10. Limits 6/4/5. Unarmed 7 (bite (STR+2)P, AP -1), Perception (smell) 5 (+2), Running 5, Sneaking 5, Tracking 6. Enhanced Senses (hearing, smell). Packs of 2-6.
- **Barghest**, p.403: 8 5 6 6 4 2 5 5, Edge 4, Ess 6, Magic 5. Init 11 + 2D6. Move x2/x6/+4. Monitor 12/10. Limits 9/5/7. Armor 3. Unarmed 8 (bite (STR+2)P, AP -1), Intimidation 7, Perception 6, Running 5, Tracking 6. Armor 3, Dual Natured, Enhanced Senses (hearing, smell, sonar), Fear, Immunity (barghest howls), Paralyzing Howl.
- **Basilisk**, p.403-404: 6 3 3 7 5 1 3 1, Edge 1, Ess 6, Magic 4. Init 6 + 1D6. Move x1/x5/+1, swimming x2/x8/+2. Monitor 11/11. Limits 8/4/5. Armor 7. Unarmed 6 (bite 8P, AP -2), Perception 4, Sneaking 3, Swimming 8. Armor 7, Petrification. Vulnerability (its own gaze, in a mirror).
- **Cockatrice**, p.404: 4 5 4 4 4 2 3 1, Edge 1, Ess 6, Magic 5. Init 7 + 1D6. Move x2/x8/+3. Monitor 10/10. Limits 6/4/4. Armor 1. Unarmed 7 (claws (STR)P, AP -1), Perception 3, Running 7, Sneaking 5. Armor 1, Immunity (its own touch), Paralyzing Touch (tail).
- **Devil rat**, p.404: 2 5 5 1 3 2 5 5, Edge 2, Ess 6, Magic 4. Init 10 + 1D6. Move x1/x2/+1. Monitor 9/10. Limits 3/4/7. Unarmed 5 (bite (STR+1)P, Reach -1), Climbing (Gymnastics) 5, Perception 4, Running 2, Sneaking 6. Animal Control (rats), Concealment (self), Immunity (toxins). Allergy (sunlight, mild). Run a swarm as a squad.
- **Ghoul** (Krieger strain), p.404-405: 7 3 5 6 5 2 4 1, Edge 3, Ess 5, Magic 1. Init 9 + 1D6. Moves as its metatype. Monitor 12/11. Limits 8/5/5. Armor 1. Unarmed 6 (claws (STR+1)P, AP -1), Assensing 4, Perception 5, Running 3, Sneaking 6. Armor 1, Dual Natured, Enhanced Senses (hearing, smell), Sapience. Allergy (sunlight, moderate), Dietary Requirement (metahuman flesh), Reduced Senses (blind; it senses astrally). Ghouls are people with a disease: many live in organised communities.
- **Hell hound**, p.405: 6 4 5 6 4 2 4 3, Edge 3, Ess 6, Magic 5. Init as printed 10 + 3D6. Move x2/x6/+4. Monitor 11/10. Limits 8/4/6. Armor 2. Unarmed 3 (bite (STR+1)P, AP -1), Exotic Ranged (fire breath) 4, Intimidation 3, Perception 3, Running 4, Sneaking 5, Tracking 5. Dual Natured, Elemental Attack (fire), Enhanced Senses (hearing, low-light, smell), Fear, Immunity (fire).
- **Sasquatch**, p.406: 8 3 4 7 3 3 5 3, Edge 4, Ess 6, Magic 4. Init 9 + 1D6. Move x2/x4/+2. Monitor 12/10. Limits 9/5/5. Reach +1. Dual Natured, Mimicry, Sapience. Peaceful unless threatened.
- **Vampire** (HMHVV), p.406: 4 3 5 4 4 3 4 5, Edge 3, Essence 2D6 (rises as it drains), Magic = Essence, at most 6. Init 9 + 2D6. Move x3/x5/+3. Monitor 10/10. Unarmed 5 (bite (STR+1)P, AP -1), Perception 5, Running 4, Sneaking 6. Dual Natured, Enhanced Senses (hearing, smell, thermographic), Essence Drain, Immunity (age, pathogens, toxins), Infection, Mist Form, Natural Weapon, Regeneration, Sapience. Allergy (sunlight, severe; wood, severe), Dietary Requirement (blood), Essence Loss, Induced Dormancy (lack of air).
- **Dragons**, p.406-408: run them as superhuman prime runners with critter powers. A western dragon has around Body 18, Strength 40, Magic 10+, Init 16 + 2D6, monitor 17/12 and Hardened Armor in the high teens. A dragon is a campaign-level foe and patron, not a fight.

Other critters (horse, shark, wild animals, more paracritters): Core p.402-406. Spirits: `magic.md`.

## Security: the response clock (Core p.351-353)

Every site has a response rating: how fast real help (the High Threat Response team, HTR) arrives after the alarm.

| Rating | Typical place | HTR arrives in |
|---|---|---|
| AAA | Downtown core, megacorp headquarters, military | 1D6 minutes |
| AA | luxury residential, corporate enclaves | 1D6 + 4 minutes |
| A | upper and middle residential, ordinary corp sites | 2D6 + 3 minutes |
| B | middle residential, industrial | 1D6 x 5 minutes |
| C | low-end residential, storage | 1D6 x 10 minutes |
| Z | Barrens, combat zones | 2D6 hours, if ever |

- Roll the time in the tray, `secret: true`, when the Alarm counter goes up to "they know". A Combat Turn is 3 seconds; a minute is 20 Combat Turns.
- A lifestyle's Extra secure or Dangerous area option moves its rating one step (`gear.md`).
- **Front-line guards** do not need to win. Their job is to delay until the HTR comes: take cover, suppress, fall back to choke points, lock doors, call in what they see.
- **The HTR** is a PR 4-6 team with heavy gear, often a mage or a rigger with drones, arriving by vehicle or helicopter. Use a sample line above.
- **Ambushes and traps**: a trap is a trigger plus a response. The trigger is a sensor or a wire the runners can spot; the response is an alarm, a locked door, gas, a turret or guards.

## Physical security (Core p.358-362)

Every test here is the runners' own roll in the tray; device ratings are 1-6 unless noted.

**Barriers and walls**: climbing, Core p.134 (`skills.md`); shooting or breaking through, Core p.197-198 (`hazards.md`).

**Fences** (Perception threshold to notice the nasty part / damage on contact, resisted with Body + Armor):

| Fence | Notice | Damage |
|---|---|---|
| Barbed wire | 1 | 4P |
| Razor (concertina) wire | 1 | 5P |
| Monofilament | 3 | 8P |
| Electrified | 2 | 6S(e), electricity rules (Core p.170) |

Getting over wire on top of a fence: Gymnastics + Agility (3) (the book names a Climbing test; in SR5 climbing is Gymnastics, Core p.134); failure means the damage. A thick mat or blanket thrown over it stops the damage.

**Locks**:
- **Key lock**: Locksmith + Agility [Physical] (lock rating, 1 Combat Turn) extended. An autopicker adds its rating in dice, or its rating can stand in for Locksmith. (The gear entry on Core p.447 says it adds to the limit instead; pack ruling: dice, as the security text says.)
- **Transponder key** (a key lock with a coded resistor): also Hardware + Logic [Mental] (lock rating, 1 minute) extended, with an electronics kit, at the same time as the picking. If one person does both, -2 dice on both tests.
- **Maglock** (keypad, card, print or other reader): first open the case, Locksmith + Agility [Physical] (maglock rating x 2, 1 Combat Turn) extended, or smash it (a barrier with Armor = maglock rating; rough work may harm the insides). Closing it again takes the same test. Then:
  - Keypad: rewire it, Locksmith + Agility [Physical] (maglock rating x 2, 1 Combat Turn) extended; or put a sequencer on it (opposed: sequencer rating vs maglock rating; win and it opens).
  - Cardreader: rewire it the same way; or a maglock passkey, which needs no open case (rating vs maglock rating, wireless +1); or a forged card from a keycard copier (copier rating x 2 vs maglock rating x 2).
- **Anti-tamper circuits** (rating 1-4): before working on the case, an extra Locksmith + Agility [Physical] (rating) test. Failure sets off the alarm.
- **Biometric locks**:
  - Fingerprint or palm: a sleeve from a cellular glove molder (molder rating vs the reader's rating), with a print to copy.
  - Retina: retinal duplication cyberware (its rating vs the reader's).
  - Voice: a recording or a voice modulator (its rating vs the reader's).
  - DNA or breath: an enzyme bath against a sample, Chemistry + Logic (5, 1 hour).
  - Face recognition: Disguise + Intuition [Mental] vs the system's rating; +2 dice in a crowd.
- **Hacking a lock** instead: a maglock is a device on the network, often slaved to the site's host; a door lock is typically device rating 2 (Matrix security, below; `matrix.md`).

**Alarms and sensors**:
- **Light switches and alarm circuits**: bypass with Hardware + Logic [Mental] (5), 1 Combat Turn for a switch, 1 minute for a circuit.
- **Wires**: a runner who fails a Perception test to spot a wire trips it. Razor or mono wire does the fence damage.
- **Trip beams**: spotting is Perception + Intuition [Mental] (2 visible, 3 infrared, 1 in smoke or dust). Getting through a beam grid: Escape Artist + Agility [Physical] against a threshold you set by how dense the grid is (pack ruling: 2 for a few beams, 4 for a dense grid).
- **Pressure pads and mesh**: spot them at threshold 3 (pad) or 4 (mesh); -2 dice once a runner has stepped on one. A runner who steps on one and notices in time (Perception 1 pad, 3 mesh) may lift off before it triggers: Reaction + Intuition (3) with -Body dice.
- **Motion sensors**: a runner moving no more than half a metre a Combat Turn may pass with Sneaking + Agility [Physical] (3), at -1 die per extra Initiative die they have. Passive ultrasound shows them within 5 m.
- **Capacitance wire**: senses bodies within 2 m.
- **Sound sensors**: Sneaking + Agility [Physical] (3) to pass. (The book names the old Infiltration skill here; Sneaking is its SR5 heir.)
- **Cameras**: Perception to spot, threshold 3 for a micro-camera. Most are devices on the site's network.
- **Chemsniffers**: the sniffer rolls its rating vs threshold 2 (3 if the explosive is sealed). +1 die per 10 rounds of ammo, per grenade, per 30 g of explosive or per 100 g of plastic explosive; -1 if wrapped in plastic. **Pheromone scanners**: rating vs 3 (2 against tailored pheromones).
- **MAD** (magnetic anomaly detector): rating in dice; 1 hit finds metal weapons and cyberware with ferrous parts.
- **Cyberware scanner** (works to 15 m): rating in dice vs a threshold of 1 for standard cyberware and weapons, 2 for alphaware or unusual items, 3 betaware, 5+ deltaware. +1 die if the target carries 2+ items, +2 for 4+, +3 for 6+.
- **Automated guns** follow the drone rules (Core p.269; `rigging.md`). **Containment systems** close doors and flood a room with gas (30 cubic metres per Combat Turn; `hazards.md`). **Marking systems** spray dye or RFID tags on intruders.

## Magical security (Core p.357-358)

- **Guards** are taught to spot magic: a glowing spell, someone mumbling, a sudden lack of sound. Their standing order is to drop the mage first. Sites limit sightlines so mages cannot see far.
- **Security mages** are on call by commlink and arrive with the HTR, or watch the site astrally on a rota. They scout in astral form, summon spirits and counterspell for the guards.
- **Mana barriers** (wards) block astral passage; their creator knows when one is breached. Barrier rules: `magic.md`.
- **Bound spirits** stand watch with set tasks (guard this hall, alert the mage), often hidden in astral space.
- **Security critters**: barghests, basilisks and hell hounds (lines above), and trained guard dogs.
- **Drones** resist mind spells well: no mind, no Willpower to fool.

## Matrix security (Core p.354-356)

- **Access limits**: a site keeps devices off the grid, running silent, or slaved to a master (a host or a spider's console). A slaved device defends with its master's ratings. A wired, direct connection to the device bypasses the master's defenses and lets the hacker face the device's own rating. Faraday cages and Noise cut the wireless.
- **Hosts** run IC; at most the host's rating worth of IC pieces are active at once, and patrol IC sweeps for intruders. IC, hosts and Overwatch: `matrix.md`.
- **Spiders** (security deckers and riggers) hold owner marks on the site's devices; GOD and its demiGODs watch the whole Matrix (`matrix.md`).
- Wired networks are rare and expensive: most sites are wireless, and most devices sit on the site's host or a WAN.
- **Typical device ratings** for things on a site: vending machine 1, camera 1, door lock 2, sensor 2, common drone 3, security drone 3, workstation 3, corporate server 4, security controller 5.

## ID checks

Scanning a SIN or licence at a checkpoint: `gear.md`, Legality, licences and fake SINs.

## Scaling for the group

Count the runners and what they can do in one pass.

- **Pay check**: the reward formula in `adventures.md` uses the strongest opposing pool. Pick opposition with that in mind.
- **Numbers**: about one to two grunts per runner at PR 1-2. About one per runner at PR 3-4, plus a lieutenant.
- **Quality**: raise PR before you raise numbers. Many low-PR grunts make the fight long, not hard.
- **Lethality**: pools of 12+ and DV 10+ can drop a runner in one pass. Give such teams cover to cross, a warning, or a way out.
- **Mages, riggers and deckers** double a group's threat. Give each runner specialist a matching rival now and then, so everyone has a fight.
- Every fight should have a way to avoid it, and every alarm a way to beat the response.

## At the Table

On the players' screen (`start_fight`, `update_fight`) each opponent has one of these kinds:

| Kind | For | What is counted |
|---|---|---|
| `squad` | a group of grunts mown down, or any group you count by heads | `heads` (up to 30): lower by one as each falls |
| `grunt` | one grunt with a monitor, or one IC | `monitor`, its Condition boxes (up to 18) |
| `lieutenant` | a group's lieutenant | `monitor`, the one Condition monitor, like a grunt |
| `named` | a named NPC or a critter with two monitors | `physical` and `stun` |
| `drone` | a drone or a vehicle | `monitor`: its Physical boxes (6 + Body / 2 for a drone, 12 + Body / 2 for a vehicle; the screen holds 18, so a bigger vehicle goes in at 18 and you keep the rest in your notes) |
| `spirit` | a spirit | `physical` and `stun` |

- **Lieutenants**: a lieutenant is a grunt (Core p.380), so it goes on screen with one Condition monitor. Tick Physical and Stun on it alike; full means out.
- **Critters**: one dangerous critter is `named`; a pack is a `squad` or several `grunt`s.
- **Professional Rating** has no field. Put it in the name: "Rustline Gangers (PR 2)". Names have at most 40 characters.
- **Group Edge** and NPC Edge have no counter on screen. Keep them in your notes.
- **Wound modifiers** on opponents are not worked out by the Table. Apply them yourself.
- **Initiative**: a group that shares a score gets one entry in `scores`. A grunt whose wounds move them off the shared score gets their own entry, under their own name.
- **Owned drones and spirits**: a runner's drone or spirit is `side: "owned"` with `owner` set to the runner. It leaves the screen with `end_fight`; keep its damage in your notes between fights.
- **Your rolls** for them: the corporate guard's SMG burst is `{mode:'pool', count:7, limit:4}`. HTR times and sensor rolls go `secret: true`.
- **Counters**: raise Alarm when security knows, and start the response clock then. Keep the Overwatch Score for hacking (`matrix.md`).
- Anything with no button (Group Edge, critter power durations, the response clock) is declared: you handle it in your notes.
