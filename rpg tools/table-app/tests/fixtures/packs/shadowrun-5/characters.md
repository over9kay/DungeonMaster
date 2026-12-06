# Shadowrun – runners

A player's character is a **runner**. Five metatypes: human, dwarf, elf, ork, troll (RotS p.12-13). Keep the game terms English on the sheet and in your rulings; narrate in the players' language.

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
Augmentations: Wired reflexes 1; Cybereyes 2 (low-light, flare compensation, smartlink)
Gear: Commlink (Device Rating 3); fake SIN (rating 4)
Contacts: Fixer "Mama Kessel" (Connection 4, Loyalty 3); Street doc (Connection 2, Loyalty 2)
```

Line by line:

- **Heading**: name, player, and the role in a few words. A magician's tradition goes here too: `a combat mage (hermetic)`.
- **Attributes**: all ten, in this order. Write the value in use, augmentations included (wired reflexes raise Reaction; the line shows the raised value). Magic 0 for the mundane. Humans run 1-6; other metatypes shift the ranges (Core p.66).
- **Essence**: 6 minus every implant's Essence cost, one decimal. Lost Essence lowers Magic too (RotS p.14, p.56).
- **Initiative**: Reaction + Intuition, the sum, then the dice (1d6, more from wired reflexes, spells or powers) and what gives the extra dice (RotS p.14).
- **Limits**: Physical, Mental, Social. You work them out: Physical = (Strength x 2 + Body + Reaction) / 3, Mental = (Logic x 2 + Intuition + Willpower) / 3, Social = (Charisma x 2 + Willpower + Essence) / 3, each rounded up (Core p.101). The roll tray offers these as buttons.
- **Skills**: `Skill rating`, comma-separated. A specialisation is its own entry with the rating + 2, after the plain skill: `Blades 4, Blades with Swords 6` (Core p.129). Knowledge and language skills go here too: `Seattle Gangs 3`; every entry needs a number, so leave the native language off and write others with their rating: `Japanese 3`.
- **Edge**: points now / the Edge attribute. The pool's maximum is always the Edge attribute.
- **Physical** and **Stun**: boxes filled / boxes. You compute the boxes: Physical = 8 + Body / 2, Stun = 8 + Willpower / 2, rounded up (RotS p.14). A full cyberlimb adds a box, a partial one half (RotS p.77). Recompute when Body or Willpower changes.
- **Overflow** (optional): `Overflow: 0/n`, n = Body, once a runner has gone past the Physical track (`combat.md`).
- **Matrix** (optional, deckers and riggers): `Matrix: 0/n` for the deck or console, n = 8 + Device Rating / 2 rounded up (RotS p.43).
- **Nuyen**, **Karma**: plain numbers, never a thousands separator: `3200`, not `3,200`. Karma is what is left to spend.
- **Qualities**: name (positive or negative, and its detail).
- **Weapons, Armor, Augmentations, Spells, Gear, Contacts**: entries separated by `;` (or `,` where no entry has a comma inside). Numbers go in round brackets after the name. A spell is its name, with its details in brackets if you like: `Stunbolt (mana, line of sight, instant, drain F-3)` (`magic.md`). A list with nothing in it is left out.

Rules for writing it: no thousands separators anywhere; one value in one place (no copies of Initiative or limits elsewhere); you, not the player, write the computed lines (Initiative, Limits, Physical, Stun, Matrix) and redo them whenever an attribute or an implant changes.

**Lifestyle** goes in Gear as one entry: `Low lifestyle (2 months paid)`. Levels: Streets, Squatter, Low, Middle, High, Luxury; a missed month risks eviction (RotS p.87-88).

## Making runners

The box uses ready-made runners, and so does this pack; full character creation is in the core book and outside starter depth.

**(a) With the owner's books.** The record sheets are not one of this pack's books yet (`rots` and `core` are); once the owner adds them and they are at hand this evening, let each player pick one of the box's runners. Read that runner's record sheet in the book's text copy (`Rules/.text/shadowrun-5/<book id>`, one file per printed page; search for the runner's name) and write it into the sheet form above, value by value. Never write a boxed runner from memory or guess a number: if the sheet is not at hand, use (b). The record sheets repeat some values and sometimes disagree with themselves; write each value once, and compute limits, Initiative and boxes yourself.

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
Weapons: Light pistol (Acc 6, DV 6P, AP -, SA, 12 rounds)
Armor: Lined coat (8)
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
Weapons: Taser (Acc 4, DV 8S(e), AP -5, SS, 4 rounds)
Armor: Lined coat (8)
Augmentations: Datajack; Cerebral booster 1
Gear: Cyberdeck (Device Rating 4, array 6 5 5 4, programs 4); commlink (Device Rating 3); fake SIN (rating 3); Low lifestyle (1 month paid)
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
Weapons: Light pistol (Acc 6, DV 6P, AP -, SA, 12 rounds)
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
Gear: Rigger command console (Device Rating 4, Data Processing 4, Firewall 5); van (Handling 3, Speed 3, Body 14, Armor 8, Pilot 2, Sensor 2, rigger interface, Condition 0/19); rotor drone (Handling 4, Speed 4, Body 4, Armor 4, Pilot 4, Sensor 3, Condition 0/8, Matrix 0/10, mounted SMG Acc 5 DV 7P AP - SA/BF 30 rounds); commlink (Device Rating 4); Low lifestyle (1 month paid)
Contacts: Mechanic (Connection 2, Loyalty 4); Smuggler (Connection 3, Loyalty 2)
```

**What the sample qualities do** (Core p. 72-85; in short):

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

## Advancement with Karma (RotS p.26)

Pay Karma after a run (`adventures.md`). Between two runs, each trait may rise by one point only, and training takes time in the story. Cost is by the **new** rating:

| Improvement | Karma | Training |
|---|---|---|
| Attribute +1 | new rating x 5 | new rating in weeks |
| Edge +1 | new rating x 5 | none |
| Active skill +1 | new rating x 2 | 1-4: days; 5-8: weeks; 9+: x 2 weeks |
| Knowledge or language skill +1 | new rating x 1 | as active skills |
| New active skill at 1 | 2 | 1 day |
| New knowledge or language skill at 1 | 1 | 1 day |
| New specialisation | 7 | 1 month |
| New spell | 5 | GM's call |

Karma for skill groups, new qualities and initiation is in the core book; at starter depth, leave them. Raising Edge raises the pool's maximum at once; recompute any line an attribute feeds.

## Contacts (RotS p.86-87)

A contact is an NPC with **Connection** (1-6, how far their reach goes) and **Loyalty** (1-6, how far they will go for the runner). Write them as `Role "Name" (Connection n, Loyalty n)`. Uses: legwork, networking, swag, favors; how to roll them is in `adventures.md`. New contacts come from play: someone the runners helped, paid or impressed. Raise Loyalty when the runners do right by them, lower it when they burn them.
