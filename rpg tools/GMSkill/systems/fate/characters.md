# Fate Core – characters

## Creating a character (pp. 29–53)

Make them together, at the table, after the world (`world.md`). It is play: ask questions, let the players answer each other. About fifteen minutes each.

1. **High concept** (p. 32): one phrase that says who this is: a job, a calling, a nature (*Wizard for Hire*, *Knight of the Fallen Order*). It will be invoked more than anything else.
2. **Trouble** (p. 34): what keeps complicating their life: a weakness of their own (*Tempted by Shiny Things*) or a problem with others (*The Guild Wants Me Back*). It must not be easy to solve and must not cripple the high concept. This is the aspect you will compel most.
3. **Name.**
4. **The phase trio** (p. 38), one aspect each:
   - *Phase one, your adventure*: each player tells in two sentences an adventure their character recently had, and takes an aspect from it.
   - *Phase two, crossing paths*: pass the adventures to another player. Each says how their character had a hand in it (helped, complicated, or solved it), and takes an aspect from that.
   - *Phase three, crossing paths again*: pass once more to someone new, same again.
   - With two players, skip phase three and make up the fifth aspect, or tell a third adventure together (p. 44).
5. **Skills** (p. 46): a pyramid: one at Great (+4), two at Good (+3), three at Fair (+2), four at Average (+1). Everything else is Mediocre (+0). Great is the cap at the start.
6. **Stunts and refresh** (p. 48): three stunts for free, refresh 3. A fourth and a fifth stunt cost one refresh each, so five stunts means refresh 1; never below 1.
7. **Stress and consequences** (p. 50): boxes 1 and 2 on both tracks. Physique for the physical track and Will for the mental one: at Average or Fair add box 3; at Good or Great add boxes 3 and 4; at Superb or more also a second mild consequence slot for that kind of harm only. Three consequence slots: mild, moderate, severe.

**Quick creation** (p. 52): to play at once, take only a high concept, the best skill and a name. Fill in the other aspects, skills and stunts during play, when they are needed; an empty skill slot may be filled at the moment the skill is first rolled. Finish the sheet after the first evening.

**A good aspect** (p. 61) can be invoked and compelled (it cuts both ways), says more than one thing, and is said plainly. If a player is stuck, ask what matters about the character and why, or leave the slot open and fill it in play.

## Skills (pp. 96–127)

The default list has 18. What each is for, and what it can do in a conflict:

| Skill | German | For | Attack | Defend |
|---|---|---|---|---|
| Athletics | Athletik | running, jumping, dodging | no | every physical attack, close or ranged |
| Burglary | Diebeskunst | locks, security, casing a place | no | no |
| Contacts | Kontakte | knowing people, finding them, rumours | no | against social advantages, through your network |
| Crafts | Handwerk | building, repairing, breaking things | no | no |
| Deceive | Täuschung | lies, disguise, feints | no | against being seen through (Investigate, Empathy) |
| Drive | Fahren | vehicles and mounts | only ramming, and you take the same harm | for the vehicle |
| Empathy | Empathie | reading people; recovery of mental consequences | no | against Deceive; turn order in mental conflicts |
| Fight | Kämpfen | close combat, armed or not | physical, same zone | against close attacks only |
| Investigate | Nachforschung | searching, piecing clues together, given time | no | no |
| Lore | Wissen | knowledge, learning; often medicine or magic | no | no |
| Notice | Wahrnehmung | spotting things in the moment; turn order in physical conflicts | no | against Stealth and ambush |
| Physique | Kraft | raw strength and endurance; physical stress boxes | no | only to block someone's movement |
| Provoke | Provozieren | scaring, angering, shaming | mental | no |
| Rapport | Charisma | making friends, charm, inspiring | no | against attacks on your good name |
| Resources | Ressourcen | money and what it buys | no | no |
| Shoot | Schießen | ranged weapons | physical, up to two zones away | no |
| Stealth | Heimlichkeit | staying unseen, hiding, shadowing | no | against Notice and being tracked |
| Will | Wille | mental fortitude; mental stress boxes | no | every mental attack |

Every skill can overcome and create an advantage in its own field. A world may rename, drop or add skills (the campaign's `world.md` says so); then settle which skills give stress boxes.

## Stunts (pp. 87–95)

A stunt bends the rules for one skill in a narrow circumstance. Three patterns:

- **A new action for a skill**: use Lore to attack with spells; use Burglary instead of Stealth to stay unseen indoors.
- **+2 to one action of a skill in a narrow circumstance**: +2 to Fight attacks when outnumbered. Or an effect worth two shifts.
- **A rules exception**, often once per scene or session, or for a fate point: once per session find a helpful contact anywhere.

Write a stunt as "Because I …, I get +2 when I use … to … when …" or "Because I …, once per session I can …". A stunt that is always on is too strong; one that never comes up is wasted. The book's lists under each skill (pp. 98–127) are examples, not a catalogue.

## Advancement

Milestones: `adventures.md`.

## The sheet in `party.md`

One block per character. Keep the keys exactly as written here; the Table reads them.

```
## <Name>  (player: <name>)
Aspects: <high concept> (high concept); <trouble> (trouble); <aspect>; <aspect>; <aspect>
Skills: <Skill> +4, <Skill> +3, <Skill> +3, <Skill> +2, <Skill> +2, <Skill> +2, <Skill> +1, <Skill> +1, <Skill> +1, <Skill> +1
Stunts: <Name> (<what it does>); <Name> (<what it does>); <Name> (<what it does>)
Fate Points: 3 (refresh 3)
Physical Stress: [ ][ ]
Mental Stress: [ ][ ]
Consequences: Mild (2): -; Moderate (4): -; Severe (6): -
Extras: …
Notes: phase trio stories, goals, people who matter
```

- **Stress**: one `[ ]` per box, as many as the character has (2, 3 or 4); a ticked box is `[x]`. Box 3 is the third one.
- **Consequences**: a free slot is `-`. A taken one is its name; once the recovery roll has succeeded, add `(recovering)`: `Mild (2): Bandaged Arm (recovering)`. A second mild slot from Superb Physique or Will is written `Mild (2, physical): -` or `Mild (2, mental): -`. An extreme consequence replaces one of the aspects on the Aspects line; note `(extreme consequence)` after it.
- **Fate points**: the first number is what they have now. The Invoke buttons on a roll take one off by themselves; for anything else (a compel refused, a declaration) the player clicks it.
- A consequence is also an aspect in the scene: when a character takes one, put it on them with `update_fight` as an aspect with one free invoke for whoever caused it, and take it off the screen when it is gone for good.
