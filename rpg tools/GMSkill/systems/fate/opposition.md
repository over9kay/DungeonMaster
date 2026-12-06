# Fate Core – opposition

Make only what the scene needs (p. 213). Most opponents need a name, two aspects and one number. Write the full ones into the GM-only notes.

## Three kinds of NPC

### Nameless (p. 214)

They have one or two aspects, one or two skills, and no consequences. Stress boxes soak physical and mental hits alike.

| Grade | They are | Skills | Stress | Taken out by |
|---|---|---|---|---|
| **Average** | rank and file, thugs, townsfolk | one or two at Average (+1) | none | any hit (1 shift) |
| **Fair** | trained: soldiers, guards, professionals | one at Fair (+2), one or two at Average (+1) | one box (1) | a hit of 2 shifts |
| **Good** | tough opposition, more so in numbers | one at Good (+3), one at Fair (+2), one or two at Average (+1) | two boxes (1 and 2) | a hit of 3 shifts |

Everything they have no skill for is Mediocre (+0). A nameless NPC may simply be an obstacle: passive opposition at their best fitting skill, no dice (p. 217). Give one a name when the players take an interest; that alone changes no number, though you may promote them to a supporting NPC (p. 217).

### Mobs (p. 216)

Identical nameless NPCs act as one. Roll once for the mob, with the teamwork bonus: +1 for every member beyond the first who has the skill at Average or better (three thugs with Fight +1 attack at +3).

**Hits and overflow**: a hit on a mob takes out one member, and the shifts beyond what that member needed go on to the next, one at a time. Against Average members every shift drops one. Against Fair or Good members, tick the boxes of the member in front; when that one is out, the next starts with empty boxes. A mob of one joins another mob or runs.

As the mob shrinks, so does its bonus.

### Supporting NPCs (p. 218)

Named people with a part in the story: a lieutenant, a rival, a friend, the faces of the world's places.

- A high concept, a trouble, and one or more other aspects.
- Four or five skills in one column: from the best downward one each (Great, Good, Fair, Average).
- One stunt.
- Two stress tracks of two boxes, plus the boxes Physique and Will give.
- One mild consequence; a moderate one too for the tough ones.
- Their best skill may be one or two steps above the best PC's, but only for serious opposition; allies are roughly the PCs' equals.
- **They concede early and often**, above all "gets away". It makes them return with fate points, and it shows the players that conceding is a move.

### Main NPCs (p. 220)

The few who drive the opposition, or the allies everything hangs on. A full sheet like a PC: five aspects, a full set of skills, stunts, both stress tracks, all three consequences. Either the PCs' equals (the same pyramid as the PCs have now), or their betters (their top skill at least two above the PCs' cap). They fight to the end if they must. You may write only what you are sure of and fill in the rest in play.

## Playing them (p. 222)

- **Right-sizing**: outnumber the PCs only with opponents of lower skill. One big opponent for the whole group needs a top skill two steps above the best a PC brings to that conflict. One main NPC per scene, except in the finale of an arc. Most opposition in a session is nameless, with one or two supporting or main NPCs on the way. Nameless and supporting NPCs make short conflicts, main ones long conflicts.
- **Let them create advantages too**: scouting the PCs, stacking free invokes, then leaving. On their home ground they may start a conflict with two or three aspects already carrying a free invoke, if they had the time to prepare.
- **Change the venue**: a fight that the PCs' sheets are made for is short. Move it to ground where the opposition is strong: a duel of words, a chase, a trial.
- Spend your fate points; they are gone at the end of the scene anyway (`rules.md`, "Your own fate points").
- Compel the opposition's own aspects when the players find them, and pay your NPC from the endless supply into your pool.

## Things that are not people (p. 208)

Treat a fire, a trap, a storm or a security system as a character when it deserves it: a skill to attack or to create aspects with, perhaps a stress box or two, perhaps an aspect to discover. If it cannot be fought, it is a challenge or a contest to get away from, not a conflict.

## At the Table

On the players' screen (`start_fight`, `update_fight`) an opponent has one of these kinds:

| Kind | For | What is counted |
|---|---|---|
| `nameless` | one Average nameless NPC | nothing: any hit takes them out |
| `trained` | one Fair or Good nameless NPC | `stress`: 1 or 2 boxes |
| `mob` | a mob of Average ones | `heads` |
| `toughMob` | a mob of Fair or Good ones | `heads`, and `stress` for the member in front |
| `supporting`, `main` | named NPCs | `physical`, `mental` (2 to 4 boxes each), `consequences` (how many slots: 1 to 4, in the order mild, moderate, severe, second mild) |
| `hazard` | a thing treated as a character | nothing |

A box is ticked by its number. When a mob member drops, lower `heads` and clear the mob's stress boxes for the next one. Their aspects go on them as aspects; keep one hidden until the characters discover it. Skills and stunts are not on the screen: they stay in your notes.
