# Shadowrun 5th Edition — core mechanics, character creation, advancement

Source: *Shadowrun, Fifth Edition* Core Rulebook (Catalyst Game Labs, 2nd printing, CAT27000). Page numbers are the book's printed pages; PDF page = printed + 2. Errata changes are folded in where marked (see `quick-start-and-errata.md`). Copyrighted book: rules summarised in my own words, with every number, threshold and game term kept exact.

## 1. Tests (pp. 44–49)

- Roll a **dice pool** of d6s (usually **skill + linked attribute**). Every **5 or 6 is a hit**.
- **Threshold**: hits needed. Success Test Thresholds: **Easy 1 · Average 2 · Hard 4 · Very Hard 6 · Extreme 8–10**.
- **Net hits** = hits above the threshold (or above the opponent's hits). They add effect (e.g. damage). GM may reward 4+ net hits with extra benefit.
- **Buying hits**: with GM approval, take **1 hit per 4 dice** (round down) instead of rolling; all-or-nothing; not when a glitch would matter.
- **Glitch**: **more than half the dice show 1**. Something goes wrong (inconvenient, not disastrous); it happens *in addition* to any success. **Critical glitch**: a glitch with **zero hits** — serious trouble.
- **Limits** cap how many hits count. Inherent limits:
  - **Physical** = [(Strength × 2) + Body + Reaction] / 3, round up
  - **Mental** = [(Logic × 2) + Intuition + Willpower] / 3, round up
  - **Social** = [(Charisma × 2) + Willpower + Essence] / 3, round up
  - **Gear limits override** inherent limits, higher or lower (weapon **Accuracy**, deck attributes, spell **Force**, etc.).
  - Limits only apply to skill + attribute pools; **tests of one or two attributes have no limit**.
- Notation: `Skill + Attribute [Limit] (Threshold)`; Opposed: `Skill + Attribute [Limit] vs. Skill + Attribute [Limit]`; Extended: `Skill + Attribute [Limit] (Threshold, Interval)`.
- **Opposed test**: both roll; the attacker/actor needs more hits than the defender (ties go to the defender); net hits = difference.
- **Extended test**: roll repeatedly, adding hits (each roll capped by the limit), one roll per interval. **Each successive roll loses one die** from the pool. Glitch: GM may subtract **1D6** from accumulated hits (≤0 = fail). Critical glitch: the test fails, all work lost.
  - Extended Test Thresholds: **Easy 6 · Average 12 · Hard 18 · Very Hard 24 · Extreme 30+**.
  - Intervals: **Fast 1 Combat Turn · Quick 1 minute · Short 10 minutes · Average 30 minutes · Long 1 hour · Consuming 1 day · Exhaustive 1 week · Mammoth 1 month**.
- **Teamwork test**: one leader, assistants roll the same skill + attribute. **Each assistant scoring ≥1 hit raises the leader's limit by 1**; **each assistant hit adds 1 die** to the leader's pool, max extra dice = leader's skill rating (or highest attribute if a two-attribute test). An assistant's glitch adds no limit increase; an assistant's **critical glitch** cancels all limit increases (plus the critical glitch's effects).
- **Trying again** after failing: cumulative **−2** per retry, until a long enough break. (Another attack is not a retry.)
- **Defaulting**: no ranks in a skill → roll **linked attribute − 1**. **Cannot default** on: Pilot Aerospace, Pilot Aircraft, Pilot Walker, Pilot Exotic Vehicle, Assensing, Aeronautics Mechanics, Arcana, Automotive Mechanic, Biotechnology, Chemistry, Cybertechnology, Electronic Warfare, Industrial Mechanics, Hardware, Medicine, Nautical Mechanics, Software, Astral Combat, Banishing, Binding, Counterspelling, Ritual Spellcasting, Spellcasting, Summoning, Enchanting skills (Alchemy, Artificing, Disenchanting), Compiling, Decompiling, Registering.
- **Specialization**: **+2 dice** on tests within it.
- Rounding: **round up** unless told otherwise.
- **Combat Turn** ≈ 3 seconds. Actions: Free, Simple, Complex (see `combat.md`).
- Levels of play: street-level, normal, prime runner (creation options, p. 64).

## 2. Edge (pp. 56–57)

Edge points refresh; the attribute only drops if you **burn** Edge. **Only on your own actions; max 1 Edge per test/action.**
- **Push the Limit**: add your **Edge rating in dice** to a test, before or after the roll; **Rule of Six** applies (each 6 is a hit and is rerolled, adding hits) — if added after the roll, only the Edge dice explode. **Ignore the limit** for that test. Lets you roll a pool reduced to 0 or less by modifiers.
- **Second Chance**: reroll all dice that didn't hit. Can't negate a glitch, no Rule of Six, no limit effect.
- **Seize the Initiative**: go first for the whole Combat Turn (several who do this act first in Initiative Score order).
- **Blitz**: roll the maximum **five Initiative Dice** for one Combat Turn.
- **Close Call**: negate a glitch, or turn a critical glitch into a glitch (not both with 2 points).
- **Dead Man's Trigger**: when about to fall unconscious or die, make a **Body + Willpower (3)** test; on success spend remaining actions on one action before blacking out.
- **Regaining**: 1 point after a fulfilling meal and a good night's sleep (8+ hours); GM may refresh 1 point for good roleplaying, heroic self-sacrifice, achieving personal goals, enduring a critical glitch without Close Call, succeeding at important objectives, being brave/smart, pushing the story, right skill at the right time, humour or drama. Never above maximum.
- **Burning Edge** (permanently lose 1 point; buy back with Karma):
  - **Smackdown**: automatically succeed with **four net hits**, ignoring limits (must be an action you can attempt).
  - **Not Dead Yet**: survive something that should kill you, barely (GM describes how).

## 3. Attributes and derived stats (pp. 51–53, 101)

Physical: **Body, Agility, Reaction, Strength**. Mental: **Willpower, Logic, Intuition, Charisma**. Special: **Edge, Essence (starts 6), Magic, Resonance**.
- **Initiative** = Reaction + Intuition + 1D6 (+ up to 4 more Initiative Dice, max 5D6).
  - Astral: (Intuition × 2) + 2D6 · Matrix AR: Reaction + Intuition + 1D6 · Matrix cold-sim VR: Data Processing + Intuition + 3D6 · hot-sim VR: Data Processing + Intuition + 4D6 · Rigging AR: Reaction + Intuition + 1D6.
- **Physical Condition Monitor** = (Body ÷ 2, round up) + 8 boxes. **Stun Condition Monitor** = (Willpower ÷ 2, round up) + 8. **Overflow** = Body (+ augmentation bonuses) extra boxes beyond the Physical track.
- **Wound modifier**: **−1 per 3 boxes** filled on each track (cumulative across both tracks).
- **Attribute-only tests (pp. 152–153):** Composure = Charisma + Willpower (threshold by situation); Judge Intentions = Charisma + Intuition vs. target's Willpower + Charisma; Memory = Logic + Willpower (threshold from the Knowledge skill table; memorising adds 1 die per hit to later recall); Lifting/Carrying = Body + Strength: lift 15 kg per Strength (+15 kg per hit), overhead 5 kg per Strength (+5 kg per hit), carry Strength × 10 kg without effort (+10 kg per hit).
- **Movement (p. 162):** Walk rate = Agility × 2 m, Run rate = Agility × 4 m per Combat Turn (all metatypes). **Sprint** (Complex Action): Running + Strength [Physical]; each hit adds **1 m** (dwarfs, trolls) or **2 m** (elves, humans, orks); max sprint tests per Combat Turn = half Running skill (min 1); long sprinting causes fatigue (p. 172).
- **Essence**: for every point **or fraction thereof** of Essence lost, both current Magic (or Resonance) and its maximum drop by 1 (so 6 → 5.9 Essence already costs 1 Magic; 5.9 → 5.0 costs no more; below 5.0 another). Essence also counts in the Social limit and never returns.
- **Living persona (technomancers):** Attack = Charisma, Sleaze = Intuition, Data Processing = Logic, Firewall = Willpower, Device Rating = Resonance.

## 4. Metatypes (p. 66)

Start/max for **BOD AGI REA STR WIL LOG INT CHA EDG**; Essence 6; Initiative REA + INT.

| Metatype | BOD | AGI | REA | STR | WIL | LOG | INT | CHA | EDG | Racial |
|---|---|---|---|---|---|---|---|---|---|---|
| Human | 1/6 | 1/6 | 1/6 | 1/6 | 1/6 | 1/6 | 1/6 | 1/6 | 2/7 | none |
| Elf | 1/6 | 2/7 | 1/6 | 1/6 | 1/6 | 1/6 | 1/6 | 3/8 | 1/6 | Low-light vision |
| Dwarf | 3/8 | 1/6 | 1/5 | 3/8 | 2/7 | 1/6 | 1/6 | 1/6 | 1/6 | Thermographic vision, +2 dice for pathogen and toxin resistance, +20% Lifestyle cost |
| Ork | 4/9 | 1/6 | 1/6 | 3/8 | 1/6 | 1/5 | 1/6 | 1/5 | 1/6 | Low-light vision |
| Troll | 5/10 | 1/5 | 1/6 | 5/10 | 1/6 | 1/5 | 1/5 | 1/4 | 1/6 | Thermographic vision, +1 Reach, +1 dermal armor, +100% Lifestyle cost |

Magic/Resonance/Edge max 6 (human Edge 7). Lucky or Exceptional Attribute (not both) raise one max by 1.

## 5. Character creation — Priority System (pp. 62–103)

**Priority table** (assign A–E once each to Metatype, Attributes, Magic/Resonance, Skills, Resources). Metatype column shows **special attribute points** (Edge/Magic/Resonance only).

| | Metatype (special pts) | Attributes | Magic or Resonance | Skills (skills/groups) | Resources |
|---|---|---|---|---|---|
| **A** | Human (9), Elf (8), Dwarf (7), Ork (7), Troll (5) | 24 | Magician or Mystic Adept: Magic 6, two Rating 5 Magical skills, 10 spells · Technomancer: Resonance 6, two Rating 5 Resonance skills, 5 complex forms | 46/10 | 450,000¥ |
| **B** | Human (7), Elf (6), Dwarf (4), Ork (4), Troll (0) | 20 | Magician/Mystic Adept: Magic 4, two Rating 4 Magical skills, 7 spells · Technomancer: Resonance 4, two Rating 4 Resonance skills, 2 complex forms · Adept: Magic 6, one Rating 4 Active skill · Aspected Magician: Magic 5, one Rating 4 Magical skill group | 36/5 | 275,000¥ |
| **C** | Human (5), Elf (3), Dwarf (1), Ork (0) | 16 | Magician/Mystic Adept: Magic 3, 5 spells · Technomancer: Resonance 3, 1 complex form · Adept: Magic 4, one Rating 2 Active skill · Aspected Magician: Magic 3, one Rating 2 Magical skill group | 28/2 | 140,000¥ |
| **D** | Human (3), Elf (0) | 14 | Adept: Magic 2 · Aspected Magician: Magic 2 | 22/0 | 50,000¥ |
| **E** | Human (1) | 12 | — | 18/0 | 6,000¥ |

**Steps:**
1. **Concept.**
2. **Metatype** and special attribute points (Edge, Magic, Resonance; unspent are lost). **Attributes**: start at metatype minimum free, 1 point = +1; spend all; **only one Mental or Physical attribute at its natural maximum** (special attributes exempt).
3. **Magic or Resonance**: magician, mystic adept (buys **Power Points at 5 Karma each**, max = Magic), adept (Power Points = Magic), aspected magician (one of Sorcery, Conjuring or Enchanting), technomancer. Free skills from the priority row must be the listed type.
4. **Qualities**: start with **25 Karma**; max **25 Karma of positive** and **25 Karma of negative** qualities (negatives give Karma).
5. **Skills**: skill points buy ranks (1 point = +1) or specializations (**1 point** each; one per skill at creation); group points buy skill groups (groups can't be split in this step). Max rating at creation **6** (7 with Aptitude); in play max **12** (13 with Aptitude). Free **Knowledge + Language points = (Intuition + Logic) × 2**. One native language free.
6. **Resources**: buy gear, augmentations, lifestyle. At creation: **Availability ≤ 12, Rating ≤ 6**. Up to **10 Karma → 2,000¥ each** (max 20,000¥). Keep **≤ 5,000¥** (rest lost); starting nuyen roll by lifestyle (below).
7. **Leftover Karma**: raise attributes/skills (advancement costs), spells **5 Karma** each (max known = Magic × 2), complex forms **4 Karma** (max = Logic), bound spirits **1 Karma per service** (Force = Magic; max spirits = Charisma), registered sprites **1 Karma per task** (Level = Resonance; max = Charisma), bonded foci (total Force ≤ Magic × 2). **Contacts**: free **Charisma × 3 Karma** for contacts; 1 Karma per Connection point + 1 per Loyalty point (minimum 2 per contact, **max 7 Karma on one contact**). Carry **≤ 7 Karma** into play.
8. **Final calculations**: Initiative, limits, condition monitors, Essence, overflow.
9. **Final touches**: background, Street Cred etc.

**Lifestyle costs (per month):** Street free · Squatter 500¥ · Low 2,000¥ · Middle 5,000¥ · High 10,000¥ · Luxury 100,000¥.
**Starting nuyen:** Street 1D6 × 20¥ · Squatter 2D6 × 40¥ · Low 3D6 × 60¥ · Middle 4D6 × 100¥ · High 5D6 × 500¥ · Luxury 6D6 × 1,000¥ (plus the ≤5,000¥ carried over).

## 6. Qualities (pp. 71–88)

### Positive (Karma cost)
- **Ambidextrous (4)**: no off-hand −2.
- **Analytical Mind (5)**: +2 to Logic tests for patterns, evidence, clues, puzzles.
- **Aptitude (14)**: one skill may be 7 at creation and reach 13.
- **Astral Chameleon (10)**: assensing your astral signatures is at −2.
- **Bilingual (5)**: a second native language.
- **Blandness (8)**: +1 threshold to recall details about you; −2 to anyone shadowing/locating you in a populated setting. (Incompatible with Distinctive Style.)
- **Catlike (7)**: +2 Sneaking.
- **Codeslinger (10)**: +2 to one chosen Matrix action that has a test.
- **Double-Jointed (6)**: +2 Escape Artist.
- **Exceptional Attribute (14)**: one attribute (incl. Magic/Resonance) max +1. Not with Lucky.
- **First Impression (11)**: +2 to relevant Social tests during the first meeting.
- **Focused Concentration (4 per rating, max 6)**: sustain one spell/complex form of Force/Level ≤ rating with no sustaining penalty.
- **Gearhead (11)**: in vehicle/chase combat, +20% Speed or +1 Handling, and +2 to difficult manoeuvres/stunts, for 1D6 minutes (may extend another 1D6 minutes).
- **Guts (10)**: +2 to resist fear and intimidation (including magical).
- **High Pain Tolerance (7 per rating, max 3)**: ignore 1 box of damage per rating for wound modifiers.
- **Home Ground (10)**: choose one: Astral Acclimation, You Know a Guy (+2 Street Cred for Negotiation with locals), Digital Turf (+2 Matrix tests in home host), The Transporter (+2 Evasion on home ground), On the Lam (+2 to find a hideout), Street Politics (+2 Knowledge tests about local gangs).
- **Human-Looking (6)**: metahuman (elf, dwarf, ork) passes for human.
- **Indomitable (8 per level, max 3)**: +1 to an inherent limit per level, split as wished.
- **Juryrigger (10)**: +2 to Mechanical tests to juryrig; −1 threshold.
- **Lucky (12)**: Edge max +1. Not with Exceptional Attribute.
- **Magic Resistance (6 per rating, max 4)**: +1 die per rating to resist spells — but you can't (choose not to) receive beneficial spells either.
- **Mentor Spirit (5)**: a mentor spirit's advantages and disadvantages (see `magic.md`).
- **Natural Athlete (7)**: +2 Running and Gymnastics.
- **Natural Hardening (10)**: 1 point of natural biofeedback filtering.
- **Natural Immunity (4 or 10)**: immune to one natural (4) or synthetic (10) disease or toxin.
- **Photographic Memory (6)**: +2 Memory tests.
- **Quick Healer (3)**: +2 to all Healing tests on/for/by you, including magical.
- **Resistance to Pathogens/Toxins (4 or 8)**: +1 to resist one category (4) or both (8).
- **Spirit Affinity (7)**: magic users only; one spirit type; +1 service from each spirit of that type and +1 to Binding tests.
- **Toughness (9)**: +1 die on Damage Resistance tests.
- **Will to Live (3 per rating, max 3)**: +1 Damage Overflow box per rating.

### Negative (Karma bonus)
- **Addiction (4 to 25)**: Mild 4 / Moderate 9 / Severe 20 / Burnout 25. Cravings (Mild monthly, Moderate ~every two weeks…); withdrawal **−4** to Mental- or Physical-based tests (psychological/physiological); Severe also −2 Social always; Burnout −6 in withdrawal and −3 Social always.
- **Allergy (5 to 25)**: Uncommon 2 / Common 7 + Mild 3 (−2 Physical tests) / Moderate 8 (−4 Physical tests) / Severe 13 (−4 all tests, 1 box unresisted Physical per minute of exposure) / Extreme 18 (anaphylaxis, −6 to everything, 1 box per 30 seconds). Lose 1 resistance die per severity step against attacks with the allergen.
- **Astral Beacon (10)**: magic users only; your signature is highly visible, lasts twice as long, assensers get −1 threshold.
- **Bad Luck (12)**: when you use Edge roll 1D6; on 1 the Edge is spent and has the opposite effect.
- **Bad Rep (7)**: start with 3 Notoriety, removable only by resolving the cause.
- **Code of Honor (15)**: won't kill a protected group (Charisma + Willpower (4) test to act against it); variant *Assassin's Creed* etc.; lose Karma/gain Public Awareness for breaches.
- **Codeblock (10)**: −2 on one chosen Matrix action.
- **Combat Paralysis (12)**: on the first Initiative test of a fight, Initiative Score is halved (round up); −3 on Surprise tests; +1 threshold on Composure under fire.
- **Dependents (3, 6 or 9)**: training and long projects take 50% longer; lifestyle +10/20/30% per month.
- **Distinctive Style (5)**: +2 to anyone trying to identify/trace/locate you; −1 threshold to recall you.
- **Elf Poser (6)**: human pretending to be an elf (social consequences if exposed).
- **Gremlins (4 per level, max 4)**: reduce by 1 per level the number of 1s needed to glitch when using moderately sophisticated devices.
- **Incompetent (5)**: one Active skill group: treated as unaware, can't default/learn. Once only.
- **Insomnia (10 or 15)**: Intuition + Willpower (4) test before resting to recover Stun; failure halves recovery (10) or negates it (15) and delays Edge refresh 24 hours.
- **Loss of Confidence (10)**: −2 on one skill (rating 4+), can't use its specialization or Edge on it.
- **Low Pain Tolerance (9)**: −1 wound modifier per **2** boxes instead of 3.
- **Ork Poser (6)**: elf/human posing as an ork.
- **Prejudiced (3 to 10)**: target group Common 5 / Specific 3 + degree Biased 0 / Outspoken 2 / Radical 5; **−2 per degree level** on Social tests with the group; in negotiation the target gets +2 per level.
- **Scorched (10)**: from Black IC/psychotropic IC/BTLs; Body + Willpower (4) test on entering VR or slotting BTLs, else side effect (memory loss, blackout, migraines −2 Physical and Mental, paranoia/anxiety) for 24 hours; Willpower (3) to face that IC without panic; −2 to resist its damage.
- **Sensitive System (12)**: cyberware Essence costs **doubled**; bioware is rejected; magic users/technomancers make a Willpower (2) test before Drain/Fading or its Value is +2.
- **Simsense Vertigo (5)**: −2 on all tests while using AR, VR or simsense (smartlinks, simrigs, image links).
- **SINner (Layered) (5 to 25)**: National SIN 5 · Criminal SIN 10 · Corporate Limited SIN 15 · Corporate Born SIN 25 (pays tax/obligations; recorded in databases).
- **Social Stress (8)**: Leadership and Etiquette glitch on one fewer 1.
- **Spirit Bane (7)**: −2 to summon/bind one spirit type; it gets +2 to resist your banishing; such spirits target you.
- **Uncouth (14)**: −2 on tests to resist acting impulsively; Social skills cost double, no Social groups; treated as unaware in Social skills below 1.
- **Uneducated (8)**: Technical, Academic Knowledge and Professional Knowledge skills: treated as unaware unless rated, can't default, cost double.
- **Unsteady Hands (7)**: −2 to Agility-based tests when symptoms manifest; Agility + Body (4) test after stressful encounters.
- **Weak Immune System (10)**: disease Power +2 on every Resistance test; can't take Natural Immunity or Resistance to Pathogens/Toxins.

## 7. Skills by linked attribute (p. 151)

- **Agility**: Archery, Automatics, Blades, Clubs, Escape Artist, Exotic Melee Weapon (Specific), Exotic Ranged Weapon (Specific), Gunnery, Gymnastics, Heavy Weapons, Locksmith, Longarms, Palming, Pistols, Sneaking, Throwing Weapons, Unarmed Combat.
- **Body**: Diving, Free-Fall. **Reaction**: Pilot Aerospace, Pilot Aircraft, Pilot Walker, Pilot Exotic Vehicle (Specific), Pilot Ground Craft, Pilot Watercraft. **Strength**: Running, Swimming.
- **Charisma**: Animal Handling, Con, Etiquette, Impersonation, Instruction, Intimidation, Leadership, Negotiation, Performance.
- **Willpower**: Astral Combat, Survival.
- **Intuition**: Artisan, Assensing, Disguise, Navigation, Perception, Tracking; Interests and Street Knowledge, Language.
- **Logic**: Aeronautics Mechanics, Arcana, Armorer, Automotive Mechanic, Biotechnology, Chemistry, Computer, Cybercombat, Cybertechnology, Demolitions, Electronic Warfare, First Aid, Forgery, Hacking, Hardware, Industrial Mechanics, Medicine, Nautical Mechanics, Software; Academic and Professional Knowledge.
- **Magic**: Alchemy, Artificing, Banishing, Binding, Counterspelling, Disenchanting, Ritual Spellcasting, Spellcasting, Summoning. **Resonance**: Compiling, Decompiling, Registering.

**Skill groups (p. 131):** Acting (Con, Impersonation, Performance) · Athletics (Gymnastics, Running, Swimming) · Biotech (Biotechnology, Cybertechnology, First Aid, Medicine) · Close Combat (Blades, Clubs, Unarmed Combat) · Conjuring (Banishing, Binding, Summoning) · Cracking (Cybercombat, Electronic Warfare, Hacking) · Electronics (Computer, Hardware, Software) · Enchanting (Alchemy, Artificing, Disenchanting) · Engineering (Aeronautics, Automotive, Industrial, Nautical Mechanic) · Firearms (Automatics, Longarms, Pistols) · Influence (Etiquette, Leadership, Negotiation) · Outdoors (Navigation, Survival, Tracking) · Sorcery (Counterspelling, Ritual Spellcasting, Spellcasting) · Stealth (Disguise, Palming, Sneaking) · Tasking (Compiling, Decompiling, Registering). A group is broken once one member is raised separately or specialised.

**Language tests (p. 151):** universal concept 1, basic conversation 1, complex subject 2, intricate subject 3, obscure subject 4; speaking lingo −2; AR display help +1 to +4. **Social skills in a foreign language: skill dice can't exceed your language rating.**

## 8. Advancement (pp. 103–107)

| Improvement | Karma |
|---|---|
| Attribute (incl. Magic, Resonance, Edge) | **new rating × 5** |
| Active skill | **new rating × 2** (new skill rating 1: 2) |
| Active skill group | **new rating × 5** |
| Knowledge / Language skill | **new rating × 1** (new skill: 1) |
| Specialization | **7** |
| New spell / ritual / preparation | **5** |
| New complex form | **4** |
| New positive quality | **Karma cost × 2** |
| Remove a negative quality | **bonus value × 2** |
| Initiate / submerge | **10 + (grade × 3)** |

Cumulative skill costs (rating 1–12/13): Active 2, 6, 12, 20, 30, 42, 56, 72, 90, 110, 132, 156, (182) · Group 5, 15, 30, 50, 75, 105, 140, 180, 225, 275, 330, 390, (455) · Knowledge/Language 1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78, (91).

**Training time:** attribute **new rating × 1 week** (Edge: no time) · skill rating 1–4 **new rating × 1 day**, 5–8 **new rating × 1 week**, 9–13 **new rating × 2 weeks** · skill group **new rating × 2 weeks** · specialization **1 month**. Instructor cuts time 25%. Per downtime: attribute +2 max (and only one Mental and one Physical attribute, or one attribute and one skill); skills +3 ratings max; skill-only focus allows (Logic ÷ 2, round up) skills at once; groups +1 per downtime and nothing else alongside. Can't train an attribute in the downtime you get augmentations for it.

**Karma rewards and nuyen per run:** see `gm-npcs-and-world.md`.
