# Shadowrun – runners

A player's character is a **runner**. Five metatypes: human, dwarf, elf, ork, troll (Core p. 50, p. 66). Building a runner from scratch: `creation.md`. Keep the game terms English on the sheet and in your rulings; narrate in the players' language.

## The sheet in `party.md`

One block per runner. Keep the keys exactly as written here; the Table reads them.

```
## Juno Vex (player: Anna), a street samurai
Metatype: Ork
Attributes: Body 6 Agility 5 Reaction 5 Strength 5 Willpower 3 Logic 2 Intuition 4 Charisma 2 Edge 2 Magic 0
Essence: 3.7
Initiative: Reaction + Intuition 9 + 2d6 (wired reflexes)
Limits: Physical 7 Mental 4 Social 4
Skills: Pistols 5, Automatics 5, Blades 4, Blades with Swords 6, Sneaking 3, Perception 3, Running 2, Intimidation 2
Edge: 2/2
Physical: 0/11
Stun: 0/10
Nuyen: 3200
Karma: 0
Qualities: High Pain Tolerance 1 (positive); Code of Honor (negative, never kills a child)
Weapons: Ares Predator V (Acc 5 (7), DV 8P, AP -1, SA, 15 rounds), Katana (Acc 7, Reach 1, DV 8P, AP -3)
Armor: Armor jacket (12)
Augmentations: Wired reflexes 1 (Reaction 4 natural); Cybereyes 2 (low-light, flare compensation, smartlink)
Gear: Commlink (Device Rating 3); fake SIN (rating 4)
Contacts: Fixer "Mama Kessel" (Connection 4, Loyalty 3); Street doc (Connection 2, Loyalty 2)
```

Line by line:

- **Heading**: name, player, and the role in a few words. A magician's tradition goes here too: `a combat mage (hermetic)`.
- **Attributes**: all ten, in this order. Write the value in use, augmentations included (wired reflexes raise Reaction; the line shows the raised value), and put the natural value in the implant's entry on the Augmentations line (`Wired reflexes 1 (Reaction 4 natural)`), since Karma costs go by the natural rating. Magic 0 for the mundane. A technomancer adds `Resonance n` after Magic (the line then has eleven). Humans run 1-6; other metatypes shift the ranges (Core p.66).
- **Essence**: 6 minus every implant's Essence cost, one decimal. Lost Essence lowers Magic and Resonance too (Core p. 52, p. 95).
- **Initiative**: Reaction + Intuition, the sum, then the dice (1d6, more from wired reflexes, spells or powers) and what gives the extra dice (Core p. 101; at most 5d6).
- **Limits**: Physical, Mental, Social. You work them out: Physical = (Strength x 2 + Body + Reaction) / 3, Mental = (Logic x 2 + Intuition + Willpower) / 3, Social = (Charisma x 2 + Willpower + Essence) / 3, each rounded up, with Essence rounded up first (Core p. 101). Augmented attributes count. The roll tray offers these as buttons.
- **Skills**: `Skill rating`, comma-separated. A specialisation is its own entry with the rating + 2, after the plain skill: `Blades 4, Blades with Swords 6` (Core p.129). Knowledge and language skills go here too: `Seattle Gangs 3`; every entry needs a number, so leave the native language off and write others with their rating: `Japanese 3`.
- **Edge**: points now / the Edge attribute. The pool's maximum is always the Edge attribute.
- **Physical** and **Stun**: boxes filled / boxes. You compute the boxes: Physical = 8 + Body / 2, Stun = 8 + Willpower / 2, rounded up (Core p. 101). A full cyberlimb adds a box, a partial one half; hands and feet do not count (Core p. 456). Recompute when Body or Willpower changes.
- **Overflow** (optional): `Overflow: 0/n`, n = Body, once a runner has gone past the Physical track (`combat.md`).
- **Matrix** (optional, deckers and riggers): `Matrix: 0/n` for the deck or console, n = 8 + Device Rating / 2 rounded up (Core p. 228).
- **Nuyen**, **Karma**: plain numbers, never a thousands separator: `3200`, not `3,200`. Karma is what is left to spend.
- **Qualities**: name (positive or negative, and its detail).
- **Weapons, Armor, Augmentations, Spells, Gear, Contacts**: entries separated by `;` (or `,` where no entry has a comma inside). Numbers go in round brackets after the name. A spell is its name, with its details in brackets if you like: `Stunbolt (mana, line of sight, instant, drain F-3)` (`magic.md`). A list with nothing in it is left out.

Rules for writing it: no thousands separators anywhere; one value in one place (no copies of Initiative or limits elsewhere); you, not the player, write the computed lines (Initiative, Limits, Physical, Stun, Matrix) and redo them whenever an attribute or an implant changes.

**Lifestyle** goes in Gear as one entry: `Low lifestyle (2 months paid)`. Levels: Street, Squatter, Low, Middle, High, Luxury (costs: `creation.md`, Core p. 95; paying and missing payments: `gear.md`, Lifestyles).

## Making runners

Two ways to get a runner: build one by the core's priority system (`creation.md`, an hour or an evening per player), or take a ready-made one below and play at once.

**(a) With the owner's books.** The box's record sheets are not one of this pack's books yet (`books.json` lists the ones that are); once the owner adds them and they are at hand this evening, let each player pick one of the box's runners. Read that runner's record sheet in the book's text copy (`Rules/.text/shadowrun-5/<book id>`, one file per printed page; search for the runner's name) and write it into the sheet form above, value by value. Never write a boxed runner from memory or guess a number: if the sheet is not at hand, use (b). The record sheets repeat some values and sometimes disagree with themselves; write each value once, and compute limits, Initiative and boxes yourself. The core's sample characters (Core pp. 112-127, with the limit fixes of the errata) can be offered the same way from the `core` text copy.

**(b) Without the books.** Offer the pack's own runners below (and Juno Vex above, the street samurai). They are invented for this pack: different people and numbers from the box. Change the name, metatype and look freely; keep the numbers until the first payday.

```
## Silas Marrow (player: -), a combat mage (hermetic)
Metatype: Human
Attributes: Body 3 Agility 3 Reaction 3 Strength 2 Willpower 5 Logic 5 Intuition 4 Charisma 3 Edge 3 Magic 6
Essence: 6
Initiative: Reaction + Intuition 7 + 1d6
Limits: Physical 4 Mental 7 Social 6
Skills: Spellcasting 6, Spellcasting with Combat Spells 8, Counterspelling 4, Summoning 4, Assensing 3, Perception 3, Pistols 2, Sneaking 2
Edge: 3/3
Physical: 0/10
Stun: 0/11
Nuyen: 1800
Karma: 0
Qualities: Guts (positive); Distinctive Style (negative, silver ink tattoos on the face)
Weapons: Colt America L36 (Acc 7, DV 7P, AP -, SA, 11 rounds)
Armor: Lined coat (9)
Spells: Stunbolt (mana, LOS, instant, Stun, drain F-3); Manabolt (mana, LOS, instant, Physical, drain F-3); Flamethrower (physical, indirect, LOS, instant, fire, Physical, drain F-3); Armor (physical, LOS, sustained, drain F-2); Heal (mana, touch, permanent, drain F-4); Levitate (physical, LOS, sustained, drain F-2)
Gear: Commlink (Device Rating 2); fake SIN (rating 3); Low lifestyle (1 month paid)
Contacts: Talismonger (Connection 3, Loyalty 2); Bartender (Connection 2, Loyalty 4)
```

```
## Tink Halvorsen (player: -), a decker
Metatype: Dwarf
Attributes: Body 4 Agility 3 Reaction 4 Strength 3 Willpower 4 Logic 6 Intuition 5 Charisma 2 Edge 2 Magic 0
Essence: 5.7
Initiative: Reaction + Intuition 9 + 1d6
Limits: Physical 5 Mental 7 Social 5
Skills: Hacking 6, Hacking with Hosts 8, Cybercombat 5, Computer 5, Electronic Warfare 4, Software 3, Hardware 3, Pistols 2, Perception 2
Edge: 2/2
Physical: 0/10
Stun: 0/10
Matrix: 0/10
Nuyen: 2400
Karma: 0
Qualities: Codeslinger (positive, Hack on the Fly); Social Stress (negative, crowds)
Weapons: Defiance EX Shocker (Acc 4, DV 9S(e), AP -5, SS, 4 rounds)
Armor: Lined coat (9)
Augmentations: Datajack; Cerebral booster 1 (Logic 5 natural)
Gear: Renraku Tsurugi cyberdeck (Device Rating 3, array 6 5 5 3, programs 3); commlink (Device Rating 3); fake SIN (rating 3); Low lifestyle (1 month paid)
Contacts: Data broker (Connection 4, Loyalty 2); Electronics dealer (Connection 2, Loyalty 3)
```

```
## Dez Okonkwo (player: -), a face
Metatype: Elf
Attributes: Body 3 Agility 4 Reaction 3 Strength 2 Willpower 4 Logic 3 Intuition 4 Charisma 6 Edge 3 Magic 0
Essence: 5.9
Initiative: Reaction + Intuition 7 + 1d6
Limits: Physical 4 Mental 5 Social 8
Skills: Negotiation 6, Negotiation with Bargaining 8, Con 5, Etiquette 4, Etiquette with Corporate 6, Perception 4, Pistols 3, Disguise 3, Intimidation 2, Sneaking 2
Edge: 3/3
Physical: 0/10
Stun: 0/10
Nuyen: 2900
Karma: 0
Qualities: Bilingual (positive, Japanese); SINner (negative, corporate limited)
Weapons: Colt America L36 (Acc 7, DV 7P, AP -, SA, 11 rounds)
Armor: Armored business suit (8)
Augmentations: Datajack
Gear: Commlink (Device Rating 5); fake SIN (rating 4) with a pistol licence; Middle lifestyle (1 month paid)
Contacts: Corporate secretary (Connection 3, Loyalty 2); Club owner (Connection 4, Loyalty 3)
```

```
## Bram Teller (player: -), a rigger
Metatype: Human
Attributes: Body 4 Agility 3 Reaction 5 Strength 3 Willpower 3 Logic 5 Intuition 4 Charisma 2 Edge 4 Magic 0
Essence: 5
Initiative: Reaction + Intuition 9 + 1d6
Limits: Physical 5 Mental 6 Social 4
Skills: Pilot Ground Craft 6, Pilot Ground Craft with Wheeled 8, Gunnery 5, Pilot Aircraft 4, Electronic Warfare 3, Hardware 2, Automatics 2, Perception 3, Navigation 2
Edge: 4/4
Physical: 0/10
Stun: 0/10
Matrix: 0/10
Nuyen: 1500
Karma: 0
Qualities: Gearhead (positive); Bad Luck (negative)
Weapons: Submachine gun (Acc 5, DV 7P, AP -, SA/BF, 30 rounds)
Armor: Armored vest (9)
Augmentations: Control rig 1
Gear: Rigger command console (Device Rating 4, Data Processing 4, Firewall 5, Noise Reduction 1, Sharing 3); van (GMC Bulldog Step-Van, Handling 3/3, Speed 3, Accel 1, Body 16, Armor 12, Pilot 1, Sensor 2, rigger interface, Condition 0/20); rotor drone (MCT-Nissan Roto-Drone, Handling 4, Speed 4, Accel 2, Body 4, Armor 4, Pilot 3, Sensor 3, autosofts Targeting (SMG) 3, Maneuvering 3, Clearsight 3, Condition 0/8, Matrix 0/10, mounted SMG Acc 5 DV 7P AP - SA/BF 30 rounds); commlink (Device Rating 4); Low lifestyle (1 month paid)
Contacts: Mechanic (Connection 2, Loyalty 4); Smuggler (Connection 3, Loyalty 2)
```

**What the sample qualities do** (Core pp. 71-85; in short; every quality: `creation.md`):

- *High Pain Tolerance n*: ignore n boxes when counting the wound modifier (rating 1: the -1 comes with the 4th box, not the 3rd). The Table counts every box, so the player steps the dice back up by 1 when the ignored box is what made the penalty, and you accept it.
- *Code of Honor*: when anyone tries to kill one of the protected group, the runner rolls Charisma + Willpower (4); on a failure they must step in and stop it. They never kill one themselves.
- *Guts*: +2 dice against fear and intimidation, magical fear included.
- *Distinctive Style*: anyone tracing or identifying the runner gets +2 dice, and witnesses remember them.
- *Codeslinger*: +2 dice on the one Matrix action named (Tink: Hack on the Fly).
- *Social Stress*: on Leadership and Etiquette a glitch needs one 1 fewer than usual (check the dice yourself; the Table does not); call for Social tests when the trigger (crowds) is near.
- *Bilingual*: a second language spoken as a native one; it needs no rating on the Skills line.
- *SINner*: a real SIN on file, biometrics included, so a botched run can be traced to the runner, and the corp knows them; on runs they use a fake SIN.
- *Gearhead*: at the controls, in a chase or vehicle fight, +20% Speed or +1 Handling and +2 dice on hard manoeuvres, for 1D6 minutes.
- *Bad Luck*: each time the runner spends Edge, roll 1D6 in secret, until it has struck once this session; on a 1 the point is spent and does the opposite (dice lost instead of gained, a glitch made critical). The button cannot know: count the roll again by hand and say so.

Gear numbers on these runners are ours. When the owner's book is at hand and an item comes into play, check its line there and correct the sheet (`gear.md`).

## Advancement with Karma (Core pp. 103-107)

Pay Karma after a run (`adventures.md`). Improving takes **downtime** in the story: you say how much time passes between runs. Cost is by the **new** rating; to rise several steps, pay each step (Agility 4 to 6 is 25 + 30 = 55). The Karma is paid when the training is finished; training may be broken off for a run but must be taken up again soon, or it starts over (Core p. 103).

| Improvement | Karma | Training time |
|---|---|---|
| Attribute (Physical, Mental, Magic, Resonance) | new rating x 5 | new rating x 1 week |
| Edge | new rating x 5 | none |
| Active skill | new rating x 2 (a new skill at 1: 2) | rating 1-4: new rating x 1 day; 5-8: x 1 week; 9-13: x 2 weeks |
| Knowledge or language skill | new rating x 1 (a new one at 1: 1) | as active skills |
| Skill group | new rating x 5 | new rating x 2 weeks |
| Specialisation (active, knowledge or language) | 7 | 1 month |
| Positive quality | listed cost x 2 | your call |
| Buying off a negative quality | its bonus x 2, with your say-so once its cause is dealt with | your call |
| Spell, ritual or alchemical preparation | 5 | `magic.md` |
| Complex form | 4 | `matrix.md` |
| Initiation (new grade) | 10 + grade x 3 | `magic.md` |

**Caps per downtime** (Core pp. 105-106):

- An attribute rises **at most 2** points; a skill (active, knowledge or language) **at most 3**; a skill group **at most 1**.
- At most two things train side by side: an attribute of each kind (Mental, Physical), or an attribute plus a skill. A runner who trains only skills may work on up to **Logic / 2** (round up) skills at once.
- A skill group or a new specialisation is trained **alone**, nothing else beside it.
- No training of an attribute in the downtime when an implant raising that attribute goes in; that time goes to recovery.
- Edge needs no time: it can be raised whenever the Karma is there.
- **An instructor** cuts the time by 25% (round down) for skills, never for attributes; the instructor's Instruction test takes a day off per hit (`skills.md`). Dependents add 50% to all training time.

**Maximum ratings**: attributes at the metatype's natural maximum (one higher with Exceptional Attribute or Lucky); skills 12 (13 with Aptitude). Raising one skill of a group breaks the group (`skills.md`).

Raising Edge raises the pool's maximum at once; recompute any line an attribute feeds (limits, Initiative, monitors, Essence-based Social limit). Write the new Karma total as what is left to spend.

## Contacts (Core p. 55, p. 98, pp. 386-388)

A contact is an NPC with **Connection** (1-12, how far their reach goes; at most 6 at creation) and **Loyalty** (1-6, how far they will go for the runner; 1 or 2 is business only, higher is friendship). Write them as `Role "Name" (Connection n, Loyalty n)`. Uses: legwork, networking, swag, favors; how to roll them is in `adventures.md`. At creation contacts are bought with Karma (`creation.md`); after that they are never bought, only earned in play: someone the runners helped, paid or impressed. Raise Loyalty when the runners do right by them, lower it when they burn them.
