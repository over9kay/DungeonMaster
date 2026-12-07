# Shadowrun, Fifth Edition – optional rules: Street Grimoire

*Street Grimoire* (SG) is the magic supplement: sixteen more traditions, a long list of new spells, adept powers and Ways, initiation ordeals and metamagic arts, new spirit types and powers, free spirits and allies, alchemy, rituals, background count and the dark paths (toxic, blood, insect, shadow). Page cites are printed pages (SG p. N); core cites are `Core p. N`. The core rule each option changes lives in `magic.md`; this file only says what SG adds or changes. Open it when a magician, adept or spirit needs more than the core gives.

## Switching this on

Nothing here is in play unless the group agreed it at session zero (or later, between runs). Write what you switched on under "How we play" in the campaign's `world.md`, one line per block, for example `SG: traditions, spells, adept powers and Ways; background count; initiation ordeals and arts; no spirit reputation`. Each heading below is its own block and can be switched on alone. When a switched-on option and the core disagree, the option wins; when it is off, the core rule stands. The dark paths (toxic, blood, insect) are opposition only unless the group says otherwise: tell the players if any of it is open to their runners.

## How these options look on the Table

- A spell from this file is cast exactly like a core spell (`magic.md`, "At the Table"): Magic + Spellcasting, the limit stepper at the Force, drain after.
- Background count is a dice penalty: the player adds it as a minus in the tray; you name the number aloud when a scene starts in such a place.
- Interrupt powers (Counterstrike, Riposte, Absorption) are a score change in `update_fight`: `score_changes: [{who, by:-5}]`.
- Spirit reputation, ally loyalty, free spirit Edge and reagent stocks have no button: keep them in the runner's block in `party.md`, for example `Ally: Lorelei (Force 4, loyalty 6)`, `Astral Reputation 1 (Spirit Index 31)`.
- Everything else here (ordeals, rituals, alchemy, mana storms) is declared: you handle it and say the numbers aloud.

## Background count and astral places (SG p. 28–37)

### Background count (SG p. 30–32)

A background count (BC) is a rating from −24 to +24. Positive values are mana made thick and coloured by emotion or events; negative values are thin mana (ebbs and voids, below). For penalties always use the absolute value.

- **Magic tests**: every test linked in any way to magic (spellcasting, summoning, a skill test that uses an active adept power such as Killing Hands) takes a dice penalty equal to the rating. Assensing, astral perception and astral combat take it too.
- **Dual-natured and astral beings** (spirits, projecting magicians, critters with astral senses) take the penalty on every action, not just magic.
- **Sustained, quickened and anchored spells, active foci and rituals** in the area lose Force equal to the rating while there. At 0 Force or less a spell fizzles, a ward or ritual collapses and a focus switches off. **No focus can be activated** inside a background count at all (SG p. 32). Anchored and quickened spells that dropped this way come back at 1 Force per hour once outside.
- **Preparations** triggered inside lose Potency equal to the rating.
- **Adepts** can turn a passive power off or on as a Simple Action, to step out of the penalty for that power.
- **Astral tracking** fails where the rating exceeds the quarry's Force or Magic.
- **Very high counts (absolute 12 or more)**: each Combat Turn, everyone who is magically active takes Stun damage equal to (rating − 12), resisted with Willpower.

**Acclimation and alignment** (SG p. 31):

- A magician exposed to a place for about a week per point of rating becomes **acclimated**: the count no longer hurts his magic, nor helps it. The core Home Ground quality gives the same for the character's home: ignore the usual count there and halve any count from a passing event (a riot that lifts BC 1 to 4 counts as 2).
- A count can be **aspected** to a tradition (a church for a Christian theurgist, a lodge, a toxic dump for a toxic magician). A magician of that tradition who is aligned with it adds the rating to his limits for magic tests there instead of losing dice. Example: Conjuring at limit 4 in a BC 3 domain of his own tradition becomes limit 7.

**Typical ratings** (SG p. 31): 1–3 for a brief strong moment or a small steady influence (a single violent crime, a bar the Awakened use, a village church, a few smoggy days); 4–6 for feeling shared by a big crowd or kept up for years (a sold-out concert, a magic university, a top-security prison, a talisman shop, a miserable and polluted city); 7–9 for events repeated over decades, which covers most great power sites and mana lines; 10–12 for sites charged over centuries; 13–15 for the strongest lines and places that matter to nearly all of humanity, such as the atomic bomb sites; 16 or more is a warp.

### Mana ebbs, voids and foveae (SG p. 32–34)

- **Ebb**: −1 to −12. **Void**: −13 to −20. The absolute value is the penalty, exactly as above. Mana is missing instead of polluted, so no tradition can be aligned to it.
- **Fovea**: a moving ebb of −7 to −12 that drains magic. It loses 1 point every 2 hours; under 4 it stops moving and is a plain ebb; it lasts at most 24 hours. While a preparation is inside a fovea it loses 1 Potency each half hour, not each hour, (every 6 hours instead of every day if it was fixated). After a fovea passes, reagents there need as many weeks as its rating to recover.

### Mana warps (SG p. 33–35)

A warp is extreme, twisted mana. Treat it as a count of 16 or more with all the effects above, plus odd, GM-chosen effects on any magic inside. Spirits and astral travel through a warp are unpredictable. (The book's ranges disagree; see Rulings.)

### Mana lines (SG p. 34–36)

- A mana line is a stream of concentrated mana crossing the land, rated **1 to 15**. Rituals can control it and aspect it to a tradition (see Geomancy and "Rituals").
- A line can throw spell-like effects with Rating × 2 dice (SG p. 34): dragon lines fire or water effects, ley lines moods (like Control Emotions), song lines both, plus movement effects like the Movement power. Three kinds add their own colour: **dragon lines** (D) follow faults, volcanic spots, rivers and lakes, touch the health of the land, and can shake the ground when disturbed; **ley lines** (L) run straight between built sites and along old trade routes, and are fought over by corps; **song lines** (S) are man-made channels, mostly in Australia, known for speeding travel and guiding the way.
- Geomancy rituals (Aspect Mana Line, Leeching, Ley Sight, Manifest Sha, Recharge Reagents; see "Rituals") work only on a line or domain.

### Mana storms (SG p. 34, 36)

A mana storm is a moving weather of magic.

- It covers an area of Rating square kilometres and drifts up to Rating km per hour. It loses 1 Rating per hour.
- Every 10 minutes it can throw up to Rating spell-like effects, each rolling Rating × 2 dice with a limit of the Rating. It can sustain at most Rating effects at once.
- Any spell cast inside a storm may surge: roll 1D6 on the table below.
- For 2 hours after it passes, reagent harvesting there gets +Rating dice.
- The Home Ground quality gives no protection inside a storm.

| 1D6 | Mana surge |
|---|---|
| 1 | Drain is Physical, whatever the hits |
| 2 | Force drops by 1D6 |
| 3 | No change |
| 4 | Reagents used are lost and cannot be used again |
| 5 | Force rises by 1D6 |
| 6 | Witch's Mark: the spell or summoning does not happen; something strange happens instead (GM's choice: blue fire on water, a falling of frogs). The caster may spend 1 Edge so it does him no harm |

### Astral topography (SG p. 28–29)

- **Astral rift**: a tear where the astral plane leaks into the physical. A mundane who stays inside fades away after a number of hours equal to his Essence.
- **Astral shallows**: places where the planes lie close. Switching between physical and astral perception there is a Free Action.
- **Alchera**: a dream-place that appears from the metaplanes. Anchored or quickened constructs in an alchera's way collapse; preparations drop to Potency 0. A materialised alchera confuses newcomers: Intuition + Willpower (3), or −2 to all actions for 10 minutes.
- **Maya cloud** (SG p. 34): an astral fog; its rating works as a Perception dice penalty and as Noise.

## Traditions (SG p. 38–53)

A tradition fixes which attribute is paired with Willpower for drain, and which spirit type the magician summons for each spell category. Pick one at creation; it cannot be changed later without the GM's word. The core gives Hermetic and Shamanic (`magic.md`); SG adds these. "Preferred spells and powers" in the book are colour only and have no game effect.

| Tradition | Combat | Detection | Health | Illusion | Manipulation | Drain |
|---|---|---|---|---|---|---|
| Aztec | Guardian | Fire | Plant | Water | Beasts | Willpower + Charisma |
| Black Magic | Fire | Water | Earth | Air | Man | Willpower + Charisma |
| Buddhism | Air | Guidance | Earth | Fire | Water | Willpower + Intuition |
| Chaos Magic | Fire | Air | Earth | Man | Water | Willpower + Intuition |
| Christian Theurgy | Fire | Water | Air | Earth | Guidance | Willpower + Charisma |
| Druid | Beasts | Water | Plant | Air | Earth | Willpower + Intuition |
| Hinduism | Beasts | Water | Plant | Air | Earth | Willpower + Logic |
| Islam | Guardian | Earth | Plant | Air | Fire | Willpower + Logic |
| Path of the Wheel | Earth | Guidance | Air | Water | Fire | Willpower + Charisma |
| Qabbalism | Air | Earth | Fire | Water | Task | Willpower + Logic |
| Shinto | Air | Water | Plant | Beasts | Man | Willpower + Charisma |
| Sioux | Beasts | Plant | Fire | Air | Guardian | Willpower + Intuition |
| Vodou | Guardian | Water | Man | Guidance | Task | Willpower + Charisma |
| Wicca | Fire | Water | Plant | Air | Earth | Willpower + Intuition (Goddess); Willpower + Logic (Gardnerian) |
| Wuxing | Fire | Earth | Plant | Water | Guidance | Willpower + Logic |
| Zoroastrianism | Man | Water | Fire | Air | Plant | Willpower + Logic |

- **Possession traditions** (Vodou and Qabbalism, SG p. 41): their spirits have the Possession power instead of Materialization. They act in the physical world by riding a vessel, a living body or an object (see "Possession and Inhabitation").
- Guardian, Guidance, Plant and Task spirits are new types (see "New spirit types").
- **Toxic tradition** (SG p. 85): the magician picks the five toxic spirit types and the drain attribute. Opposition only by default.
- **Insect tradition** (SG p. 94): Combat Soldier, Detection Scout, Health Caretaker, Illusion Nymph, Manipulation Worker; drain Willpower + Intuition. Opposition only.

## New spells (SG p. 102–119)

All are cast like core spells; the core rules for each category and keyword apply (`magic.md`). Below are the spells most likely to matter at the table. Columns: Type (P physical, M mana), Range (T touch, LOS, (A) area), Damage for combat spells, Duration (I instant, S sustained, P permanent), Drain. The rest of the chapter, by page: Disrupt [Focus], Destroy [Free Spirit] and Destroy [Vehicle] (p. 103); Astral Message, Astral Clairvoyance, Dragon Astral Signature, Mana and Astral Window, [Sense] Cryptesthesia (p. 106–108); Ambidexterity, Alleviate Addiction and [Allergy], Enabler, Fast (p. 109–110); Double Image, Dream, Euphoria and Opium Den, Switch Vehicle Signature, Foreboding, Hot Potato, [Sense] Removal (p. 111–112); Bug Zapper, Calm Animal and Calm Pack, Clean [Element], Control Animal and Control Pack, [Element] Aura and Wall, Fashion, Glue and Glue Strip, Increase and Decrease Noise, Increase and Decrease Gear Limits, Mana Static, Makeover, Offensive Mana Barrier, Preserve, Protect Vehicle, Pulse, Slow Vehicle, Shape [Material], (Critter) Form, Spirit Barrier and Spirit Zapper, Sterilize (p. 113–119).

### Combat spells (SG p. 102–106)

| Spell | Type | Range | Dmg | Dur | Drain | What it does |
|---|---|---|---|---|---|---|
| Corrode / Melt / Sludge [Object] | P | T / LOS / LOS (A) | P | I | F-3 / F-2 / F-1 | indirect acid damage that harms only the one kind of object the formula names; other things are untouched |
| Firewater / Napalm | P | LOS / LOS (A) | P | I | F-2 / F | indirect; the damage counts as both Fire and Water damage; suitable armour mods can protect |
| Ice Spear / Ice Storm | P | LOS / LOS (A) | P | I | F-3 / F+1 | indirect Cold damage; Ice Storm also leaves an icy surface |
| One Less / Slay / Slaughter [Metatype/Species] | M | T / LOS / LOS (A) | P | I | F-6 / F-4 / F-1 | Death Touch, Manabolt and Manaball that work only on one named species or metatype |
| Insecticide [Insect spirit] | P | LOS | P | I | F+1 | a Slay variant against one named kind of insect spirit |
| Radiation Beam / Burst | P | LOS / LOS (A) | P | I | F-3 / F-1 | Radiation damage; toxic lodge only |
| Pollutant Stream / Wave | P | LOS / LOS (A) | P | I | F-3 / F-1 | Pollutant damage; toxic lodge only |
| Shattershield | M | T | P | I | F-3 | a Death Touch on a mana barrier; touch its physical part or astral form; it resists with Force + any defender's Counterspelling |

The Ram / Wreck / Demolish [Object] set (p. 104–105; T / LOS / LOS (A), drain F-5 / F-3 / F-1) is Shatter, Powerbolt and Powerball against one named kind of object. Not usable on vehicles. Doors and walls resist with their barrier rating, other items with Object Resistance; a damaged item gives −1 to tests using it for every 3 points of damage.

**Elemental damage** (SG p. 105). **Pollutant**: treat the hit as a toxin (inhalation, immediate, Power equal to the DV) that deals Physical damage and can cause anaphylactic shock; armour gives no dice, a chemical seal does. A victim who does not resist all the damage goes into shock: 1 unresisted Physical box each Combat Turn until he is stabilised (Core p. 209) or dies. **Radiation**: Physical damage; armour gives no dice unless it has a radiation-resistance upgrade, whose rating then adds to both the damage and the toxin resistance. Every hit is also a toxin causing Nausea (Core p. 409), its DV equal to the attack's net hits before damage resistance. Use the core toxin rules (`hazards.md`) for the resistance.

### Detection spells (SG p. 106–108)

| Spell | Type | Range | Dur | Drain | What it does |
|---|---|---|---|---|---|
| Borrow Sense | M | T | S | F-3 | the subject uses one sense of a chosen target who fails to resist; Perception through it is limited by the net hits |
| Animal Sense / Eyes of the Pack | M | T | S | F-5 / F-1 | the same, from one animal or several |
| Catalog | P | T | S | F-3 | the subject can list every non-living item in the touched area whose Object Resistance the caster beats; net hits set the detail |
| Diagnose | M | T | I | F-3 | health, illness and injuries of the target; detail by net hits on the core detection table, more than Assensing gives |
| Enhance Aim | P | T | S | F-1 | each hit counts the shooter 10 m closer for range modifiers; no Take Aim needed; stacks with scopes and smartlinks |
| Hawkeye | P | T | S | F-1 | +1 die per hit on visual Perception; stacks with other aids |
| Mindnet / Mindnet Extended | M | T (A) | S | F / F+1 | Mindlink for a willing group around the touched person; threshold is the number of others; anyone who leaves the range drops out |
| Night Vision | P | T | S | F-3 | low-light vision |
| Spatial Sense / Extended | P | T | S | F-3 / F-1 | a sense of the layout around the subject while sustained; detail by net hits |
| Thought Recognition / Area | M | T / LOS (A) | S | F / F+2 | checks whether a target is thinking of a word, image or thing chosen at casting; no digging |
| Translate | M | T | S | F-4 | subject and one chosen target understand each other's speech, the gist rather than exact wording |

### Health spells (SG p. 109–110)

| Spell | Type | Range | Dur | Drain | What it does |
|---|---|---|---|---|---|
| Awaken | M | T | S | F-3 | wakes an unconscious subject and holds off Stun effects while sustained; threshold equals his Stun modifier (1 if he is just asleep) |
| Crank | P | T | S | F-3 | each hit counts as an hour of sleep against Fatigue; long abuse can become an addiction (GM's call) |
| Decrease Reflexes | P | T | P | F-2 | resisted with Reaction + Counterspelling; Force must be at least the Reaction; each net hit −1 Initiative Score |
| Forced Defense | M | T | I | F-1 | Magic + Spellcasting against Body (+ Counterspelling); the target breaks off and goes on Full Defense for Combat Turns equal to the hits |
| Increase / Decrease Inherent Limits | P | T | S | F-1 | one chosen inherent limit up or down by 1 per net hit (minimum 1); one limit at a time |

### Illusion spells (SG p. 111–112)

| Spell | Type | Range | Dur | Drain | What it does |
|---|---|---|---|---|---|
| Camouflage Check / Physical Camouflage | M | LOS | S | F-2 / F | +1 die per hit to resist being spotted; the first fools only living eyes, the second sensors too |
| Decoy / Chaff | P | LOS / LOS (area, see Rulings) | S | F-3 / F-1 | swamps a sensor; each hit over its Object Resistance lowers its rating by 1 |
| Stink / Stench | M | LOS / LOS (area, see Rulings) | S | F-3 / F-1 | −1 die per net hit to all the target's actions; past his Willpower he is helpless (GM's call); the caster is immune |
| Sound Barrier | P | LOS (A) | S | F-3 | a shell of Silence: only sound crossing its edge is stopped; works on devices too |
| Vehicle Mask | P | T | S | F-3 | a vehicle or drone looks, sounds and smells like another of about its size; each net hit can move its Signature by 1 |

### Manipulation spells (SG p. 112–119)

| Spell | Type | Range | Dur | Drain | What it does |
|---|---|---|---|---|---|
| Bind / Net Bind | P | LOS / LOS (A) | S | F-2 / F-1 | each net hit −1 Agility; at 0 the target cannot use his limbs (crawl or hop at a quarter speed); he defends at −net hits; break free with Strength + Body against Force × 2; works on drones too |
| Mana Bind / Mana Net | M | LOS / LOS (A) | S | F-2 / F-1 | the mana versions of the same |
| Catfall | P | LOS | S | F-3 | the target falls hits × Force metres unharmed; subtract that from a longer fall |
| Compel Truth | M | LOS | Special | F-1 | the target cannot knowingly lie, though he may stay silent; lasts minutes equal to the hits |
| Deflection | P | LOS | S | F-1 | +1 die per hit to defend against ranged physical attacks |
| Fix | P | T | P | F | repairs a non-living object (vehicles and drones too) of up to Force × hits kg; beat its Object Resistance |
| Gecko Crawl | P | T | S | F-3 | walk on walls and ceilings at Force × hits metres per turn; slick surfaces may still need Climbing |
| Interference | P | LOS (A) | S | F-1 | jams every signal in the area whose rating is below the hits, the caster's own gear included |
| Lock | P | LOS | S | F-1 | holds a door shut with Strength equal to the Force (beat its Object Resistance); opening it is Strength against Force |
| Mist | P | LOS (A) | I | F-3 | fog with a visibility modifier equal to the hits, fading by about 1 per Combat Turn |
| Reinforce | P | LOS | S | F-1 | an object of up to Magic square metres gets +1 Armor and Structure per hit |
| Shapechange | P | LOS | S | F-3 | a willing subject becomes a normal animal whose base Body is within 2 of his own; +1 to its Physical attributes per hit; Mental stays; can cast but not speak |
| Turn to Goo | P | LOS | S | F+1 | Magic + Spellcasting against Body (+ Counterspelling); Force at least the Body; living flesh turns to goo, the target is unconscious, the goo is a barrier of Armor Body + net hits |

## Adept powers (SG p. 169–176)

Bought with Power Points as in the core (`magic.md`, "Adepts"). PP is the cost; "/level" means per level.

| Power | Cost | What it does |
|---|---|---|
| Analytics | 0.5/level | +1 die per level on tests to find patterns, evidence or solve puzzles |
| Animal Empathy | 0.25/level | +1 die per level on Animal Handling |
| Berserk | 1 | rage: +1 each Physical attribute, −1 each Mental; lasts Magic × 2 Combat Turns; to stop early, Willpower + Charisma (Magic × 0.5); drain Magic × 0.5 rounded up |
| Berserker's Rage | 1 | needs Berserk; ±2 instead of ±1, lasts Magic × 4 minutes, stopping threshold 9 − Magic (at least 3) |
| Blind Fighting | 0.5 | the penalty for fighting blind is only −1 |
| Cloak | 0.25/level | +1 die per level to resist detection spells |
| Cool Resolve | 1/level | +1 die per level on opposed social tests |
| Commanding Voice | 0.25/level (max 3) | +1 die per level on Intimidation or Leadership the adept starts, against up to Charisma targets |
| Counterstrike | 1/level | interrupt, −5 Initiative: after a successful block, the next melee attack gets +level dice plus the block's net hits |
| Elemental Body | 1 | needs Elemental Strike; Complex Action: an elemental field; strikes at (Magic × 2)P, AP −(Magic × 0.5), and anyone hitting the adept in melee takes the same; lasts Magic Initiative Passes; on ending, drain (Magic × 0.5) + passes active |
| Elemental Strike | 0.5 | needs Killing Hands; unarmed attacks carry one element's effect for Magic Combat Turns |
| Elemental Weapon | 0.5 | the same through a weapon focus |
| Empathic Healing | 0.5 | Magic + Willpower; take 1 box of Physical damage off a patient per hit, onto yourself |
| Facial Sculpt | 0.25/level | +1 die per level on Disguise; a face held for Magic hours |
| Flexibility | 0.25/level (max 3) | each level −1 threshold to squeeze through gaps and slip restraints; harder to hold in unarmed combat |
| Freefall | 0.25/level | +3 m of safe fall per level |
| Hang Time | 0.25/level | +1 die per level on climbing; cling to a wall for a short time per level |
| Inertia Strike | 0.5 | adds half Magic to Strength for knockdown |
| Kinesics Mastery | 0.5 | needs Kinesics; two adepts with it pass detailed messages by body language |
| Linguistics | 0.25 | learns a language by exposure: (12 − Magic) hours, minimum 1, then Logic + Intuition; success gives Rating 1 free |
| Magic Sense | 0.5 | Detect Magic at a range of Magic × 10 m |
| Melanin Control | 0.5 | Complex Action: change skin and hair colour for Magic hours |
| Metabolic Control | 0.5 | slows the body: each hour of trance pushes the sleep-fatigue interval out 3 hours; also slows dying |
| Missile Mastery | 1 | throws improvised objects as weapons: (STR)P, Accuracy 3 |
| Motion Sense | 0.5 | feels movement within Magic metres; hard to ambush |
| Nerve Strike | 1 | an unarmed hit takes 1 Agility or Reaction per net hit instead of dealing damage |
| Nimble Fingers | 0.25 | +1 die on Palming and fine work; Change Gun Mode, Insert or Remove Clip and Use Simple Device become Free Actions |
| Pain Relief | 1 | Magic + Agility on a patient; each net hit ignores 1 Stun box for a while |
| Penetrating Strike | 0.25/level (max 4) | unarmed attacks get AP −1 per level |
| Plague Cloud | 0.5 | toxic adepts only: Free Action; all ranged fire to or from the adept counts as at least moderate smoke; melee attackers resist pollution |
| Rapid Draw | 0.5 | quick-draw any holstered weapon, threshold −1 (stacks with a quick-draw holster) |
| Riposte | 0.5/level | interrupt, −5 Initiative: counterattack after a successful parry |
| Skate | 1 | runs over water, thin ice or fragile surfaces for Magic metres per push |
| Smashing Blow | 1 | DV doubled against barriers |
| Spirit Claw | 0.25 | Free Action: a weapon of spirit energy for hitting spirits |
| Spirit Ram | 0.5 | a spirit-force push: Reach Magic/2, DV Magic, AP −Magic/2 |
| Stillness | 0.25/level (max 3) | utterly motionless for about an hour per level; hard to spot, also by heat |
| Sustenance | 0.25 | needs one meal a day; hunger interval 7 days, thirst 3 days |
| Temperature Tolerance | 0.25/level | +1 die per level to resist heat and cold, including elemental fire and cold |
| Three-Dimensional Memory | 0.5 | Complex Action to memorise a space of Magic × Magic cubic metres; recall it later in full |
| Toxic Strike | 0.5 | toxic adepts only; needs Killing Hands; Elemental Strike with pollutant or radiation |

## Ways (SG p. 176–178)

A Way is a positive quality for adepts and mystic adepts. Cost 20 Karma each (Burnout's Way 15 Karma at creation). Only one Way at a time.

**The discount** (SG p. 176): for every 2 full points of Magic, the adept may buy one level of a power on his Way's list at half its PP cost. A power that already costs 0.25 PP per level cannot be halved.

| Way | Benefit | Discount list |
|---|---|---|
| Artisan's | Adept Centering works for Technical and Vehicle skills; a qi focus for those skills costs 2 Karma less to bond | Three-Dimensional Memory, Metabolic Control, Improved Potential (Mental), Improved Ability (Technical or Vehicle skill), Heightened Concentration, Enhanced Perception, Analytics |
| Artist's | Adept Centering cancels penalties on artistic Performance or Artisan tests | Voice Control, Nimble Fingers, Metabolic Control, Kinesics Mastery, Improved Ability (Artisan), Enhanced Perception, Cool Resolve, Astral Perception |
| Athlete's | +1 effective initiate grade for Adept Centering on Athletics skills | Wall Running, Rapid Healing, Spirit Ram, Skate, Pain Resistance, Improved Potential, Improved Physical Attribute, Improved Ability, Great Leap |
| Beast's | an animal totem (a mentor spirit, with its advantages and disadvantage); +1 die Animal Handling, +4 with the totem's species | plus one power of choice, Traceless Walk, Motion Sense, Mystic Armor, Magic Sense, Killing Hands, Enhanced Perception, Elemental Strike, Combat Sense, Berserk, Astral Perception, Animal Empathy |
| Burnout's | for an adept who lost at least 2 Magic to augmentation: new standard-grade augmentations cost Essence as alphaware (price unchanged); the quality ends after he regains 2 Magic | none |
| Invisible | bonding a focus for a physical non-combat skill costs 2 Karma less | Wall Running, Traceless Walk, Three-Dimensional Memory, Skate, Nerve Strike, Motion Sense, Killing Hands (printed "Hands"), Great Leap, Enhanced Perception, Critical Strike, Combat Sense, Blind Fighting |
| Magician's | mystic adepts: may learn every non-adept metamagic they qualify for | any power except Improved Reflexes |
| Speaker's | +1 die on flexible signature and masking; a focus for Improved Ability (social skill) costs 2 Karma less | Voice Control, Three-Dimensional Memory, Kinesics Mastery, Improved Potential (Mental or Social), Improved Ability (social skill), Enhanced Perception, Cool Resolve, Analytics |
| Spiritual | a mentor spirit (its advantages and disadvantage); +1 die on all Conjuring; +2 dice on social tests with others who follow the same mentor | plus one power from another Way's list, Mystic Armor, Magic Sense, Killing Hands, Enhanced Perception, Elemental Weapon, Elemental Strike, Astral Perception |
| Warrior's | bonding a weapon focus costs 2 Karma less | Rapid Draw, Motion Sense, Missile Mastery, Killing Hands, Improved Potential (Physical), Improved Ability, Critical Strike, Counterstrike, Combat Sense, Blind Fighting |

## Initiation (SG p. 139–159)

### Cost and discounts (SG p. 139–140)

- The core cost stands: **10 + (new grade × 3) Karma** (`magic.md`).
- Each of these cuts the cost by 10%, to at most 30% off: initiating with a **magical group** (Group Bond ritual), passing an **ordeal**, and **schooling** (a teacher, about 10,000¥ and 5 weeks).
- The first technique of each art (below) comes free with the art. Further rituals and enchantments of the same art cost the Karma and time of initiating to your current grade (no new grade needed); each further metamagic still needs a new grade. School rituals cost 5 Karma; adept enhancements cost 2 Karma and a day.

### Ordeals (SG p. 140–142)

Pick one per grade; the GM plays it out.

| Ordeal | What it asks |
|---|---|
| Nine Paths | 29 days of training; an opposed test of one attribute + current grade against its partner attribute + the desired grade. Pairs: Resilience Strength/Body, Flow Willpower/Logic, Balance Agility/Intuition, Spirit Willpower/Intuition, Harmony Body/Charisma, Instinct Reaction/Intuition, Time and Space Logic/Intuition, Control Willpower/Strength, Satori Charisma/Magic |
| Metaplanar quest | only for those who can astrally project: a meditation ritual of Force = the desired grade, lasting Force hours, then a journey to face the Dweller on the Threshold that the GM runs (`magic.md`, astral rules); may be retried |
| Asceticism | at least 29 days without modern technology or magical conveniences (no electronics, vehicles, foci, fetishes, spirits; basic tools only); over sessions agreed with the GM, the character uses many skills (suggested at least Magic tests a session); not twice in a row |
| Deed | a significant act for the magician's beliefs; the GM decides when it counts |
| Familiar | for an initiation into Invocation: work out an ally's spirit formula and summon it at the end (Ally Conjuration instead of Summon Great Form Spirit; see "Allies") |
| Geas | accept a geas (core geas rules) that can never be removed |
| Oath | only for members of a magical group: an oath to obey its rules and strictures; only the first oath of a lifetime counts |
| Hermit | at least 29 days at Street lifestyle (not for someone already living at Street); a Survival test every 7 days, threshold at least 2 and rising; a failure restarts it; not twice in a row |
| Sacrifice | permanently give up 1 point of a fitting attribute (not a Rating 1 attribute, not an augmented one); its natural maximum also drops by 1; the scar can never be hidden or repaired by surgery; repeated, a different attribute each time before reusing one |
| Thesis | Logic + Arcana (8 + grade, 1 week) extended test to write a magical treatise; if every copy is lost, a geas or the grade |
| Masterpiece | Artisan + Intuition (8 + grade, 1 week), a work of art; same risk as a thesis |

### The arts and what they teach (SG p. 143–159)

An art is learned as a metamagic; each opens its techniques, rituals and enchantments. "First one free" applies per art.

- **Geomancy** (SG p. 143): rituals Aspect Mana Line, Leeching, Ley Sight, Manifest Sha, Recharge Reagents.
- **Necromancy** (SG p. 143): rituals Grave Binding, Death Mark, Whisper of Bones, Blood Sight; enchantments Hand of Glory, Mortis Optigram.
- **Psychometry** (SG p. 144–146): techniques Sympathetic Linking, Symbolic Link, Mystic Restraints, Psychometry. **Sympathetic Linking**: a small object tied to the target (his seat cushion, a photo) stands in for a material link in a ritual, but the ritual's Force counts 2 higher when the target resists in the sealing step (4 higher with a symbolic link). **Psychometry**: touch an object and roll Assensing + Intuition + grade [Astral] to read its imprint; −2 to everything else while reading, and the reading cannot be stopped (it takes a minute, five, or longer: the GM picks, or rolls 1D6 to choose).
- **Divination** (SG p. 147): Augury and Sortilege rituals; Danger Sense metamagic.
- **Invocation** (SG p. 147): Ally Conjuration, govi (alchemy), Summon Great Form Spirit.
- **Channeling** (SG p. 148): when summoning, the magician may let the spirit possess him instead of staying astral or materialising (decide at summoning). It works like Possession (see "Possession and Inhabitation") except: he keeps his own skills and control of his body; handing control to the spirit, or using one of its powers, costs a service each; Mana spells and powers against him are resisted with the lower Mental attribute of the two, and their damage hits both; the spirit stays until its services end, he dismisses it, or its time runs out. Also unlocks the Living Vessel Preparation ritual and Inanimate Vessel enchanting.
- **Exorcism** (SG p. 148–149): pull a spirit out of a vessel by touch. Willpower + Charisma against the spirit's Force × 2 (a magician who has Banishing may instead roll his Banishing test with Willpower added). Net hits add up over attempts; at a total equal to the Force the spirit is pushed into astral space and starts to suffer Evanescence. Each attempt costs Drain of twice the spirit's hits (not net hits); magicians resist it by tradition, adepts with Body + Willpower. Works only on channeled spirits, spirits with Possession, and true-form inhabiting spirits.
- **Masking** (SG p. 149): Extended Masking hides up to grade items (foci, spells, spirits) whose Force is below the magician's Magic. Paper lotus (fake magic items).
- **Flexible Signature** (SG p. 149–150): Astral Doppelganger ritual; Astral Bluff; Flux (the aura shifts; rituals against him need Force + 4 + grade).
- **Apotropaic magic** (SG p. 150–152): Door Ward, Charged Ward, Trap Ward rituals; Reflect Spell, Deflect Spell, Greater Reflection, Shielding, and **Absorption**: an interrupt (−5 Initiative) against a spell aimed at him, Magic + Counterspelling [Force]; each hit lowers the spell's Force by 1 and gives the magician 1 charge he can spend on his own spells within 1 + grade Combat Turns; at most Magic charges.
- **Quickening arts** (SG p. 152): Quickening, Anchoring, Trap Ward.
- **Advanced Alchemy** (SG p. 152–153): Dispersion, Fixation; advanced triggers and magical compounds (see "Alchemy").
- **Advanced ritual spellcasting** (SG p. 153): Imbue; Efficient Ritual (half the time, drain +2); Greater Ritual (add Magic to Force for limit, area and effect).
- **Advanced spellcasting** (SG p. 153): Penetrating Spell (before casting a combat spell, lower its DV by 1 to make its AP 1 better, up to Force points; DV at least 1; drain +1 per point: a Force 5 Fireball at 5P, AP −5 becomes 3P, AP −7, drain +2); Spell Shaping (carve people out of an area spell).
- **Centering** (SG p. 154): Light of Dharma ritual; Centering metamagic.
- **Cleansing** (SG p. 154–155): Circle of Cleansing ritual, Smudging. The metamagic: Counterspelling + Magic + grade [Astral] against the background count; each net hit lowers it by 1 for Magic Combat Turns; then resist drain.
- **Sensing** (SG p. 155): Kything ritual, Astral Powder, Far Sensing.
- **Undecided Way** (SG p. 156): Infusion (+0.5 PP per grade), Qi Sculpt.
- **Way enhancements** (SG p. 156–159), each a metamagic for followers of that Way: Athlete (Air Walking, Supernatural Prowess), Artist (Pied Piper, Skin Artist), Beast (Claws, Apex Predator, Totem Form), Burnout (Hot Qi), Invisible (Shadow Touch, Stillness of the Void), Magician's (Digital Celerity, Master of the Nine Chakras), Spiritual (Exorcism, Psychometry, Domain of the Spiritual: lowers the background count around him by 1 + grade), Speaker (Silver-Tongued Devil, Fae-Touched, Presence), Warrior (Barrage, Domain of the Warrior, Master of Taijiquan).

## Spirits (SG p. 191–207)

### New spirit rules (SG p. 191–193)

- **Astral movement**: a spirit can travel home to its native plane as a Complex Action, and no mana barrier blocks that trip. By going there and coming back it can also get past a dual-natured mana barrier, but only to reach its conjurer on the other side.
- **Disruption**: a disrupted spirit stays away for (28 − Force) days, at least 24 hours.
- **Spirits in vessels**: noticing that a person or object holds a spirit is Perception + Intuition (6 − Force).
- **Long-term binding**: pay Force Karma to bind a spirit for up to a year and a day.
- **Fettering**: Force × 3 Karma and 1 point of Magic; the spirit gains Banishing Resistance and stays bound to the magician. One fettered spirit at a time (an ally counts).
- **Reckless Conjuring**: summon with a Simple Action instead of a Complex one; the limit drops by 2 and drain rises by 3. Once per Action Phase.

### New spirit types (SG p. 192–193)

F = Force. Physical Initiative is listed; astral Initiative is F × 2 + 3D6 as for all spirits. All have Edge F/2.

| Type | B | A | R | S | W | L | I | C | Physical Init |
|---|---|---|---|---|---|---|---|---|---|
| Guardian | F+1 | F+2 | F+3 | F+2 | F | F | F | F | (F × 2 + 1) + 2D6 |
| Guidance | F+3 | F-1 | F+2 | F+1 | F | F | F | F | (F × 2) + 2D6 |
| Plant | F+2 | F-1 | F | F+1 | F | F-1 | F | F | (F × 2) + 2D6 |
| Task | F | F | F+2 | F+2 | F | F | F | F | (F × 2 + 2) + 2D6 |

Skills, powers and optional powers (SG p. 192–193):

- **Guardian**: powers Sapience, Movement, Materialization, Magical Guard, Guard, Fear, Astral Form; optional one combat skill, Psychokinesis, Natural Weapon (DV F + 2), Elemental Attack (element chosen at summoning), Concealment, Animal Control; skills Unarmed Combat, Perception, Exotic Ranged Weapon, Counterspelling, Clubs, Blades, Astral Combat, Assensing.
- **Guidance**: powers Shadow Cloak, Search, Sapience, Materialization, Magical Guard, Guard, Divining, Confusion, Astral Form; optional Influence, Fear, Enhanced Senses (one), Engulf; skills Unarmed Combat, Perception, Counterspelling, Astral Combat, Assensing, Arcana.
- **Plant**: powers Silence, Sapience, Materialization, Magical Guard, Guard, Fear, Engulf, Concealment, Astral Form; optional Search, Noxious Breath, Movement, Confusion, Accident; skills Unarmed Combat, Perception, Exotic Ranged Weapon, Counterspelling, Astral Combat, Assensing.
- **Task**: powers Search, Sapience, Movement, Materialization, Binding, Astral Form, Accident; optional one Technical or Physical skill, Psychokinesis, Influence, Enhanced Senses (one), Concealment; skills Unarmed Combat, Perception, Astral Combat, Assensing, Artisan.
- A possession tradition swaps Materialization for Possession on all of these.

### New spirit powers (SG p. 193–199)

For the full list, use the page. The ones that come up most:

- **Anaphylaxis**: a toxin with Power = Force; a victim in shock takes 1 box a turn until First Aid (2) succeeds.
- **Astral Gateway**: opens a way to the spirit's plane for others.
- **Aura Masking**: masking metamagic with Edge as the grade.
- **Banishing Resistance**: when banished, the spirit adds services equal to its Edge.
- **Deathly Aura**: Charisma + Willpower against Force × 2, or fear.
- **Desire Reflection**: Magic + Intuition against Willpower + Intuition; shows the victim what he wants.
- **Devouring**: Force × 2 against an object's Object Resistance; eats it.
- **Divining**: answers a question about the future.
- **Possession** (SG p. 196–197): see "Possession and Inhabitation" below.
- **Inhabitation** (SG p. 195–196): see "Possession and Inhabitation" below.
- **Realistic Form**, **Sense Link**, **Silence** (a sphere of hush, radius Magic metres; sound tests and sonic attacks lose Magic), **Sonic Projection** (Force × 2 against Willpower; each net hit is a penalty while it lasts), **Storm** (Magic × 100 m radius; every target is under suppressive fire; base DV Force, Physical).

### Possession and Inhabitation (SG p. 195–197)

These two powers replace Materialization for possession traditions and for insect and some other spirits. Neither is on the Table: declared, the GM handles it.

**Possession** (Physical, Complex Action, touch):

1. The spirit rolls Force × 2 against the vessel: a living one resists with Intuition + Willpower, an object with its Object Resistance pool (Core p. 295). A prepared vessel (SG p. 135) gives the spirit +6 dice.
2. If the spirit fails, it is pushed back to the astral plane and must wait for the next dawn or dusk before trying that vessel again. The same wait applies after it is banished out of a vessel (normal Banishing works on it).
3. If it wins, spirit and vessel are one dual-natured being until the possession ends.

While it rides a **living** vessel:
- Each point of Force cuts the wound modifier by 1, down to 0.
- For each Physical attribute where the Force is higher than the host's, the host's attribute rises by half the Force, rounded down.
- Mental and Special attributes are the spirit's (a ridden technomancer has no Resonance). Initiative uses the new attributes and the spirit's Initiative Dice.
- Only the spirit's own skills apply; it cannot reach the host's knowledge.
- It cannot use AR, cybernetic interfaces, or any augmentation that needs active control.

While it rides an **object**:
- Half its Force (rounded down) is added to the vessel's Structure and Armor, its Object Resistance, or its Physical attributes, whichever fits.
- Initiative uses those raised figures (or the spirit's own if the object has none) and the spirit's dice.
- It can use its powers through the object but can only move it the way the object can move: a possessed gun fires, but it does not walk or run its smartgun. Electronic, DNI and wireless functions are out of reach.

**Services and the end.** Possession costs no service. When the services run out, or the conjurer orders it, the spirit leaves and the vessel goes back to normal but keeps its damage.

**Damage.** Damage already taken by either side stays; only the worse of the two wound modifiers applies (then reduced by Force for a living host). Physical damage taken while joined goes on one track, and both keep all of it afterwards, added to what they had. The host's Physical attributes drop back when the spirit leaves while the damage stays, which can kill.

**Playing it.** A magician ridden by his own bound spirit knows what it does and can still command it. Let that player voice the spirit so he is not left out; you may do the same for a host ridden by a friendly spirit. The spirit still gets none of the host's skills or memories.

**Inhabitation** (Physical, automatic, self):

1. It needs a prepared vessel (SG p. 135) inside a magical lodge whose Force is at least the spirit's.
2. The merge takes days equal to the spirit's Force. Moving the vessel out of the lodge before the end usually kills both (you may spare the host).
3. At the end the spirit rolls Force × 2 against the vessel's Willpower + Intuition (an object: its Object Resistance). Its conjurer, if any, may add his Binding to either side. A critical glitch by the spirit means the merge fails and that vessel is closed to it for good.
4. The net hits pick the form:
   - **True form** (spirit 2+ net hits, or the vessel critically glitches): the vessel is used up. The spirit gets Astral Form and Materialization, looks nothing like the vessel, keeps only its own skills and attributes, and may stay in either world forever without a conjurer. Disrupted, it can only come back by inhabiting a new vessel.
   - **Hybrid form** (neither side gets 2 net hits): one dual-natured being. Physical attributes rise by the Force. It keeps the host's natural abilities, part of the host's memory but not one of the host's skills (the spirit uses its own). It gains Immunity to Normal Weapons and cannot take Astral Form. The body shows signs of the spirit (SG p. 192). It need not go home when its services end and may stay on as an uncontrolled spirit. It can use DNI, and the host's cyberware still works.
   - **Flesh form** (vessel 2+ net hits): the host's abilities, knowledge and skills stay (Conjuring skills excepted) and it looks just like the host. It gains Aura Masking, Dual-Natured, Immunity to Normal Weapons and Realistic Form.

An inhabiting spirit is in the physical world all the time. Banishing cannot split it from the vessel and it cannot leave by choice. It is disrupted only when the vessel is destroyed or dies from Physical overflow. In a living host it takes full control; the host's own spirit is normally destroyed (you may rule otherwise for the story).

### Spirit qualities (SG p. 199)

- **Restless** (spirits only): gets free hits equal to Force/3 (rounded up) against binding; an ally with it gets 6 − Loyalty extra dice to break free.
- **Servile** (spirits only): one free hit for the conjurer on summoning and binding it.
- **Spirit Champion** (positive, 14 Karma): spend Force × 5 drams of reagents on a summoning for +1 die (on top of reagents for the limit); binding needs only Force × 20 drams and gets +1 die.
- **Spirit Pariah** (negative, 14 Karma): a summoning needs Force × 5 drams first, or fails; binding needs Force × 30 drams and takes −1 die.

### Allies (SG p. 200–202)

An ally is a spirit built by its magician, bound for life.

**The formula.** The magician needs a spirit formula: Arcana + Logic [Mental] (Force × 5, 1 day) extended test, or a metaplanar quest. Someone else who writes it may keep a copy.

**Building it (Karma cost):**

1. Force: 8 Karma × Force.
2. Form: one of Materialization, Inhabitation (needs a prepared vessel), or Possession. Extra materialised forms cost 2 Karma each; switching form is a Complex Action.
3. Powers: always Astral Form, Banishing Resistance, Realistic Form, Sapience and Sense Link, plus one power per point of Force from spirits of the conjurer's tradition. More cost 5 Karma each.
4. Skills: always Assensing, Astral Combat, Perception, Unarmed Combat. More cost 5 Karma each (never Conjuring skills).
5. Spells: 3 Karma each for spells the magician knows, 5 for ones he does not (the formula is still needed).

**Conjuring it.** In a lodge of at least the ally's Force: summon, then bind at once (core rules), drain as for a spirit of that Force. On success pay the Karma; if you cannot, the ritual fails. An Inhabitation ally then merges with its vessel over Force days.

**What an ally can do:**

- Attributes equal its Force; its Edge equals its master's Edge.
- It is a full magician (no Conjuring skills, no initiation) and counts as fitting every spell category for Aid Sorcery and Aid Study.
- Services never run out; it does not count against the bound-spirit limit.
- **Resist Drain**: the ally can take its master's drain (use its Magic to see whether the drain is Physical), or the master buys one extra hit on his drain test per box of unresisted Physical damage the ally takes. Abuse breeds hatred.
- It starts at **Loyalty 6** and can lose loyalty when mistreated.
- **Enhancing it** (Ritual of Change): rewrite the formula (same test), rebind in a lodge of its Force, pay the Karma for the changes; raising Force costs 16 Karma per point above the first Force.
- **Breaking free**: only during a Ritual of Change or when the master is knocked out by drain or damage, and only if it feels wronged. Force × 2 [Force] against the master's Binding + Magic [Mental]; any net hit frees it. The master then resists drain of 2 per spirit hit.

### Free spirits (SG p. 202–205)

- **Going free**: when a spirit slips its bond, the GM decides; Force 6 and up, and long-bound spirits, tend to go free. Random: Edge [Force] (3); −4 dice if it was unbound, +2 if it knew metahumans well; success means free with Edge 1, +1 Edge per net hit.
- A free spirit gains Banishing Resistance, counts as a full magician (no Conjuring skills), and gains one new power per point of Edge (from its type's optional powers, Astral Gateway, Aura Masking, Divining, Energy Drain (Essence), Materialization, Possession, Realistic Form, a metamagic with Edge as grade, or a free-spirit power).
- **Karma**: it cannot earn Karma; it must be given Karma through a spirit pact or a ritual with its formula (1 hour per point). It spends it like a runner: attributes start at its old Force with no racial maximum; raising Force costs new Force × 10.
- **True name**: its spirit formula. Ways to learn it: find where it was imprinted (Assensing + Intuition [Astral] (3), then Arcana + Logic [Mental] (Force × 5, 1 day)); a metaplanar quest; or design one from scratch after Assensing + Intuition [Astral] (5), with Arcana + Logic [Mental] (Force × 10, 1 day). The spirit always knows where every copy is.
- **Summoning with the formula**: anyone holding it can call the spirit; no roll, no drain, no services.
- **Binding with the formula**: Force × 25 drams, Force hours, anywhere; Binding + Willpower [Mental] against Force + Edge; net hits are services. No drain. A glitch gives it one free Combat Turn; a critical glitch frees it.
- **Banishing**: net hits reduce its unspent Edge; at 0 it is sent home until its Edge refills. To keep it out for good, destroy a copy of the formula at once and win Banishing + Willpower [Mental] against Force + Edge.
- **Free-spirit powers** (SG p. 204–205): Astral Projection (inhabiting spirits only), Mutable Form, Personal Domain (slowly builds an aspected count up to Force/2), Regeneration, Spirit Pact. **Greater powers**, at most one per spirit: Hidden Life, Energy Drain (Karma), Vessel Trading, Wealth (once a month, Magic + Edge [Force]: 10,000¥ of mineral reagents per hit).

### Spirit reputation (SG p. 206–207)

An option on its own. You track a **Spirit Index** for each conjurer, secretly.

| Act | Index |
|---|---|
| Disrupting a normal spirit | 1 |
| Destroying a disrupted spirit on its home plane | 5 |
| Banishing a spirit, then conjuring the same one | 2 |
| Rebinding | 1 per binding test after the first |
| Binding a free spirit; permanently banishing or destroying one | 5 each |
| Long-term binding | 10 |
| Fettering | 20 |
| Using an ally's Resist Drain | 5 |
| Using the Spell Binding service | 20 |
| Exposing a spirit to toxic or corrupted mana | 1 per hour |
| Exposing a spirit to a mana void | the count per hour |
| Losing an ally | 20 |

- An act that helps the spirit world (destroying a toxic, blood or insect spirit) earns nothing.
- For an act worth 5 or less, the conjurer may burn (Astral Reputation + 1) × (the act's index) drams of radical reagents to earn nothing for it.
- **Astral Reputation** = 1 per 25 Spirit Index. It is a dice penalty on Summoning, Binding and Banishing, and on social tests with spirits.
- An ally's Loyalty drops by 1 each time its master's Astral Reputation rises by 1 (and comes back if it falls). Summoning a new ally: its Loyalty starts at 6 − Astral Reputation; at 0 the ritual fails.
- **Setting it right**: take a conjuring geas (−1 Astral Reputation each), or the Atonement ritual (see "Rituals").

### Mentor spirits (SG p. 199–200, 86)

Same rules as core mentors (`magic.md`). A disadvantage test that fails is played out.

| Mentor | All | Magician | Adept | Disadvantage |
|---|---|---|---|---|
| Berserker | +2 Composure | +2 Combat spells (physical type only) | 2 free levels split between Mystic Armor and Pain Resistance | strong disagreement: Charisma + Willpower (3) or attack the offender, meaning harm |
| Chaos | +2 Con | +2 Illusion spells | 2 free levels of Improved Potential | cannot keep damaging secrets; in a calm public scene, Willpower + Intuition (3) or stir trouble |
| Peacemaker | +2 Negotiation | +2 Detection spells | 2 free levels of Enhanced Perception | at the start of a fight Charisma + Intuition (3) or no Physical-damage actions; retest each turn after the team takes damage |
| Oracle | +2 Arcana | +2 Detection spells | free Astral Perception | a haunting question: Willpower + Intuition (3) or spend Intuition + Logic [Mental] (5, 1 hour) researching it; must take Divination at grade 1 |

Toxic mentors (SG p. 86), for opposition: **Doom** (+2 Demolitions or a combat skill; +2 Combat spells; free Killing Hands; cannot stop a fight), **Disease** (+2 against pathogens and toxins; +2 to summon or bind plague spirits; free Plague Cloud; flees unless his side outnumbers), **Mutation** (+2 a Physical skill; +2 Health spells; Attribute Boost 2 free; −1 to all actions while outclassed by a rival), **Pollution** (+2 Chemistry with pollutants; +2 to summon or bind one toxic spirit type; free Toxic Strike; in clean places must spend a day despoiling on a failed test).

## Alchemy and enchanting (SG p. 209–221)

### Preparations: clarifications (SG p. 210)

These answer core questions about preparations (`magic.md`, "Alchemy"):

- Only one preparation can be triggered per Combat Turn, with a Simple Action.
- On triggering it rolls Force + Potency [Force]. Reagents raised Potency at creation; they do not raise this limit.
- An inactive preparation is a sympathetic link to its maker. It is dual-natured only while active, so it cannot be triggered from astral space.
- One box of Physical damage to it ruins the magic.
- A contact-triggered preparation works on whoever touches it after the maker lets go; the touched person cannot dodge, only resist.
- Once triggered, it can be dispelled or resisted like any spell but not switched off.

### Advanced triggers (SG p. 219), needs Advanced Alchemy

| Trigger | Effect | Extra drain |
|---|---|---|
| Delayed command | up to 60 seconds of delay, set at creation | +2 |
| Target-specific contact | goes off only for the person whose material link was used; is a sympathetic link to both | +1 |
| Gender or metatype contact | goes off only for one gender or metatype | +3 |
| Anchored: background count | an anchored spell fires when the area's count changes | +1 |
| Anchored: detection spell | a quickened detection spell aims the anchored one | +1 |

Anchored timed triggers can wait from 1 Combat Turn to Force months.

### Reagents (SG p. 209–211)

- **Refined reagents**: 10 drams of raw reagents, about 10 hours in an alchemy lab, then Alchemy + Magic [Astral] (3). Success gives 1 dram refined. On a miss, the shortfall is the number of raw drams lost; a critical glitch loses them all.
- **Radical reagents**: the same from 10 drams of refined.
- **Orichalcum**: 30 drams of radical reagents (10 gold, 10 copper, 10 cinnabar) circulated about 28 days with tending every 8–12 hours; then Alchemy + Magic [Astral] (3) for 1 dram. On a failure: Body + Magic (3) or hallucinations (core disorientation) for 8 hours per missing hit, and each later failure adds 8 more hours.

### Magic items (SG p. 211–217)

The full price index is SG p. 217. Items made with Artificing must be attuned: Intuition + Magic [Astral] (5, 1 hour) extended test. Once attuned, an item lost or left behind may lose its attunement (daily BC × 2 (3) test, SG p. 211).

- **Aqua fictus**: makes a mundane object look magical for 12 hours; spot it with Alchemy + Magic [Mental] (3).
- **Aqua fortis**: shows traces of orichalcum (gold) and other Awakened elements (violet).
- **Aqua regia**: dissolves orichalcum without spoiling it (8 oz per dram); as an acid, 14P, AP −4. A dram of orichalcum in aqua regia is the shadow mage's cash.
- **Aqua vitae**: alchemical liquor, Addiction Rating 4.
- **Astral powder** (needs Psychometry): a thrown paper sphere makes a 3 m cloud that clings to spirits, projecting magicians, wards and sustained spells, so mundanes can Observe in Detail on them.
- **Fetish** (SG p. 212): 1 dram of radical reagents; a spell learned with the fetish has drain −2 (minimum 2). A spell must be learned separately for fetish use.
- **Govi** (needs Invocation): a vessel holding a watcher spirit; Potency falls by 1 a week; releasing the watcher is a Simple Action.
- **Hand of Glory** (needs Necromancy): a preparation from a dead person's hand that lends one physical skill he had, limited by the Force, for Potency minutes; recharging needs the maker's blood.
- **Inanimate vessel** (needs Channeling, SG p. 214): radical reagents = 5 × the spirit's Force; Force at least the spirit's; the Alchemy test must beat the greater of the object's Object Resistance or Force; takes 10 days minus net hits (minimum 1).
- **Mortis optigram** (needs Necromancy): photographs the last thing a dead person's eyes saw (20 minutes; cybereyes do not work).
- **Mystic restraints** (needs Psychometry): Artificing with the symbolic-link Force; net hits set the restraint's Force, which lowers the wearer's Magic. Cuffs up to Force 8 (useless on cyberarms), masks up to 12, jackets up to 18. Flux metamagic reduces them by the grade.
- **Magecuffs and magemasks** (SG p. 215): cuffs give a 15S electric shock when the wearer casts or projects; a mask demands Willpower + Intuition (4) to project.
- **Quicksilver camera**: takes an astral photograph in 2 minutes; assensing the photo has threshold +2 and limit 4 (limit 3 for a copy); the photo is a sympathetic link to what stayed in the shot.
- **Shofar** (needs Exorcism): Force × 2 against a spirit's Force + Willpower; a materialised spirit that loses retreats and loses the service it was doing; a free spirit flees as if feared.
- **Symbolic link** (needs Psychometry, SG p. 216): Artificing at a Force set by how well the maker knows the target; it lasts net-hit days and is a material link back to the maker.

| Maker knows the target... | Required Force |
|---|---|
| intimately, or holds a material link | 2 |
| has assensed him, or has an original astral photo | 4 |
| has a copy of an astral photo | 8 |
| has met him | 12 |
| not at all | 16 |

### Magical compounds (SG p. 218–220), needs Advanced Alchemy

- A compound is a preparation with a set reagent (at least 1 refined dram of it) and a fixed effect. Starting characters cannot know the formulas.
- Active for Potency × 10 minutes; inactive, it loses 1 Potency a day.
- To stop an active compound, touch it and use Disenchanting against twice its Force; each net hit lowers its Force.
- **Empowered compounds** grant a spell or critter power: the user rolls Potency in place of Spellcasting and Force in place of Magic; using it again costs drain.
- On a subject with augmentations, lower both Force and Potency by his lost Essence.
- When the effect ends, an **aftereffect** strikes for as long again and cannot be healed, even by magic. Side effects (SG p. 220): blinded (one eye −4 on sight tests, both −8 on everything), stunned (−10 Initiative each turn), deafened (one ear −2, both −4 on hearing), unable to speak, bleed out (1P per action that is not First Aid), one-armed, weak side (−2 on melee defence), broken grip, fatigued (resist (Potency)S), winded (no sprinting), nauseated (Body + Willpower (4) or vomit for a turn at −4), slow death (2P a minute), slowed (half movement).
- Sample compounds: AgHexHex (against Mist Form), BDNB (against Paralyzing Howl), Lot's Curse (Petrify), Sage (Detect Magic, Extended), Spirit Strength (Hardened Mystic Armor), Witch's Moss (Paralyzing Touch).

## Rituals (SG p. 121–137)

Rituals follow the core procedure (`magic.md`). **Adepts** may lead their own rituals with a suitable skill in place of Ritual Spellcasting (Animal Handling for Attune Animal and Empower; a Technical skill for Attune Item). New keywords: **Adept** (adepts and mystic adepts only, no group help), **Blood** (needs a sapient death; not for sane runners), **Contractual** (two or more willing parties form a bond), **Mana** (on a mana line or domain), **Organic Link** (needs the remains themselves, not a symbolic or sympathetic link). Unless stated, a ritual takes Force hours.

| Ritual | Keywords | In short |
|---|---|---|
| Alarm Ward | Anchored | a thin ward that alerts the maker when crossed; noticing it astrally is Assensing + Intuition [Astral] (3) |
| Aspect Mana Line | Mana | Force = twice the line's Force; aspects Magic × 20 m of a line to the leader's tradition; repeat it monthly for months equal to the line's Force to make it permanent (a failed month adds a month); rivals compete, most net hits holds that month; the controller adds the line's Force as dice to magic on that ground and to Search for reagents |
| Atonement | Contractual | face the Dweller on the Threshold; Force = 2 × Astral Reputation; spend up to 1 + net hits Karma, each point −1 Astral Reputation |
| Attune Animal | Adept | befriend a non-sapient animal (Animal Handling + Charisma [Social] (12, 1 week)), ritual Force ≥ its Willpower, pay Karma equal to its Essence; it gains Sense Link; at most initiate-grade animals |
| Attune Item | Adept | learn the item (Logic + Technical (12, 1 week)), then attune it for bonuses (SG p. 124 table) |
| Charged Ward | Anchored | a ward that hits astral attackers with Stun equal to its Force and can throw spells back at half Force |
| Circle of Cleansing | Anchored, Mana | Force = the background count; each net hit lowers a positive count by 1 in a sphere of radius Magic metres around the anchor, for 1 hour + 1 per net hit; ebbs and voids are untouched |
| Group Bond | Contractual | forms a magical group with strictures; gives the initiation discount |
| Masking Ward | Anchored | magic inside of Force ≤ the ward's looks mundane from outside |
| Recharge Reagents | Geomancy | one spent dram back per net hit (up to the line's Force); the line loses 1 Force for a week |
| Spirit Pact | Contractual | a bond with a free spirit; Karma = 2 × its Force; pacts on SG p. 137 |
| Trap Ward | Anchored | an alarm ward that turns solid when crossed |

The other rituals, by page (SG p. 122–137): Astral Doppelganger, Augury and Sortilege, Blood Bond, Blood Rite, Blood Sight, Death Mark, Dispersion Circle, Door Ward, Empower, Far Sensing, Grave Binding, Imbue Item, Kything, Leeching, Ley Sight, Light of Dharma, Living Vessel Preparation, Manifest Sha, Obfuscating Ward, Polarized Ward, Smudging, Summon Great Form Spirit, Whisper of Bones. Living Vessel Preparation and Grave Binding matter for possession; Blood rituals are for opposition only.

**Group strictures** (SG p. 129–131): a magical group chooses strictures (attendance, belief, exclusive membership, exclusive ritual, fraternity, obedience, service, secrecy and others); breaking one costs standing or Karma as the page sets out. Tattoo magic (SG p. 131) lets a group bond carry spells in tattoos.

## Dark paths (SG p. 84–101), for opposition

- **Toxic magic** (SG p. 84–89): toxic magicians and adepts, their mentors (above) and arts: **Corruption** (banish a spirit with the grade as bonus dice, then summon it to twist it toxic) and **Taint** (Cleansing in reverse: raises the count). Toxic domains are usually BC 1–6 and the toxic is aligned to them. Toxic spirits (SG p. 87–88): Noxious (air), Abomination (beasts), Barren (earth), Nuclear (fire), Plague (man), Sludge (water); stat blocks on the page.
- **Blood magic** (SG p. 89–91): the **Sacrifice** metamagic turns a victim's life into blood magic points (1 per 3 boxes from a willing or non-sapient victim, 1 per box from an unwilling sapient one; +4 dice against a restrained victim). Points add to Force, count as Magic for drain type, cut drain, are stored in an athame, or call blood spirits (SG p. 91). Adept arts: Cannibalize, Power Bleed.
- **Shadow spirits** (SG p. 91–92): muse, nightmare, shade, succubus, wraith; each follows free-spirit rules and has its own compulsion. **Shedim** (SG p. 93): spirits that wear corpses.
- **Insect spirits** (SG p. 93–99): summoned into a prepared human host (Inhabitation); without one they fade within hours (Evanescence). The shaman adds his Binding to the merge. A Queen or Mother is a free spirit raised from a nymph with Invocation; if she is destroyed, the shaman loses his Magic. Hive types: ant, locust, termite, and others; solitary: beetle, cicada, firefly, mantid, mosquito. Castes: caretaker, nymph, scout, soldier, worker, queen/mother. Stats SG p. 98–99.
- **Other beings** (SG p. 100–101): the manananggal and the engkanto, with the Evanescence weakness.

## Not covered here

Magic in society, law and schooling (SG p. 10–27), the magical societies (SG p. 54–65) and the book's fiction are setting colour: read them only for ideas. They change no rules.

## Rulings

- **Mana warp range**: SG p. 31 calls a positive count of 16 or more a warp, while SG p. 33 gives warps as −16 to −20. Treat a warp as an absolute value of 16 or more, with either sign.
- **Keyword and range disagree** on a few spells. The pack follows what the spell's own text says it does. **Stench, Chaff and Control Pack** are printed with plain LOS range, but their text calls them the area versions: treat them as LOS (A).
- **Napalm's drain** is printed as plain F, heavier than Firewater's area step would suggest; use it as printed.
- **Radiation Beam and Burst** are printed with their keywords swapped (Beam "direct, area" at LOS; Burst "indirect, elemental" at LOS (A)). Play both as indirect elemental spells, Beam single-target and Burst area, like the Pollutant pair.
- **Physical Camouflage** is printed as a Mana spell, but its text says it fools sensors as well as living eyes. Play the text: it works on cameras and sensors (Camouflage Check does not).
- **Insecticide** is printed with the area keyword but plain LOS range, and its text calls it a variant of Slay: by the same rule, treat it as single-target LOS.
- **Invisible Way's list** prints "Hands": read Killing Hands.
- **Drain and background count**: the book does not list drain among the penalised tests. This pack does not take the count off drain resistance.
