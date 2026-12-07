# Shadowrun – gear

Open this when an item comes into play, when the runners shop, sell loot, show an ID or pay rent. The rules here are complete. The catalogue lines are the common items from the core book (Core p.416-466, 2nd printing with errata); for anything not listed, the page cite says where its line is. When an item enters play, write its numbers on the runner's sheet in round brackets, once, on the list it belongs to (`characters.md`). Drugs and toxins are in `hazards.md`; foci and magical supplies in `magic.md`; programs in `matrix.md`; vehicle and drone combat in `rigging.md`.

Optional: see options-runandgun.md / options-runfaster.md.

## Reading a weapon line (Core p.417)

| Number | What it does in play |
|---|---|
| **Acc** (Accuracy) | the attack's limit. `5 (7)` is without and with the built-in accessory (usually a smartgun used with a smartlink). |
| **Reach** | melee length; the longer weapon has the edge (`combat.md`). |
| **DV** (Damage Value) | base boxes on a hit, before net hits. `P` Physical, `S` Stun, `(e)` electrical, `(f)` flechette. Melee often reads `(STR + n)P`: write it out with the runner's Strength. |
| **AP** (Armor Penetration) | added to the target's Armor before the soak: `-2` takes two off, `+5` adds five. |
| **Mode** | SS single shot, SA semi-auto, BF burst, FA full auto. What each does is in `combat.md`. |
| **RC** (Recoil Compensation) | cancels that much recoil. In brackets: with all built-in accessories in use. |
| **Ammo** | rounds and how it loads: (c) clip, (d) drum, (m) internal magazine, (b) break action, (cy) cylinder, (ml) muzzle-loader, (belt). |
| **Avail**, **Cost** | see Buying gear below. |

Sheet: `Heavy pistol (Acc 5 (7), DV 8P, AP -1, SA, RC -, 15(c))`.

**Which skill**: Pistols for hold-outs, light and heavy pistols and tasers; Automatics for machine pistols, SMGs and assault rifles; Longarms for shotguns and sniper rifles; Heavy Weapons for machine guns, assault cannons and launchers; Archery for bows and crossbows; Throwing Weapons for knives, shuriken and grenades; Blades, Clubs and Unarmed Combat for melee (knucks, shock gloves and implant blades are Unarmed); Exotic Melee or Exotic Ranged for the odd ones, such as the monowhip (Core p.130-132).

## Buying gear (Core p.416-418)

**Availability** is a number plus a letter. No letter: legal for anyone. `R` Restricted: legal only with a licence (below). `F` Forbidden: a crime to own outside the military and a few corps. Items with no Availability at all are standard goods: buy them at the listed price in any shop, but the sale leaves a record on the buyer's SIN.

**At creation** (Core p.94, 418): nothing above Availability 12 or rating 6, and augmentations add at most +4 to any one attribute.

**The Availability test** (Core p.418), for anything with an Availability number:

1. The buyer (or their contact, below) rolls an opposed test: Negotiation + Charisma [Social] against dice equal to the item's Availability. Roll the item's dice in the tray.
2. Paying more helps: each extra 25% of the price adds +1 die. The most is +12 dice, when the buyer pays 400% of the price in all.
3. Result:
   - **Buyer wins**: the item comes at the agreed price. Delivery time (table) is divided by the net hits.
   - **Tie**: it comes, but the delivery time is doubled.
   - **Buyer loses**: no seller found. Try again after twice the delivery time.
   - **Glitch**: the deal draws attention (police, a rival, a seller who talks). **Critical glitch**: the worst of that, and no item.
4. Take the nuyen off the sheet when the item is in hand.

| Cost of the item | Base delivery time |
|---|---|
| up to 100¥ | 6 hours |
| 101-1,000¥ | 1 day |
| 1,001-10,000¥ | 2 days |
| 10,001-100,000¥ | 1 week |
| over 100,000¥ | 1 month |

**Through a contact** (Core p.388, 418): the contact rolls instead, with their own Negotiation + Charisma, and adds their Connection to their Social limit. They may charge a finder's fee (see Contacts in `adventures.md`). Pack ruling: if the contact has no sheet, roll Connection x 2 as their pool.

**Gear above the street's reach**: pack ruling: for Availability 20 or more, ask whether a seller could exist at all for this contact; if not, getting it is a run of its own.

## Selling loot: fencing (Core p.418-419)

1. **Find a buyer**: extended Etiquette + Charisma [Social] (threshold 10). Each roll takes the item's delivery time from the table above. The item's own Availability may be added as dice in a teamwork style: hot items are easier to place on the black market.
2. **Haggle**: opposed Negotiation + Charisma [Social] against the buyer's. The base price is 25% of the listed cost; each net hit moves it 5% up (seller wins) or down (buyer wins).
3. Standard goods (no Availability) fetch next to nothing: anyone can buy them new.
4. **Glitch or critical glitch on the Etiquette test**: the search draws attention, as a glitch on the Availability test does. **Glitch or critical glitch while haggling**: the buyer is insulted; the deal may be off, or worse.
5. Once a price is named, the runner sells, or tries another buyer from step 1.
6. **A contact as fence**: the contact takes the goods with no questions and pays the runner 5% x Loyalty of the listed value.

## Legality, licences and fake SINs (Core p.362-364, 419, 442-443)

- **Licences** exist only for Restricted (R) things; nothing makes a Forbidden (F) item legal. One licence covers one item or kind: a firearm licence (concealed carry is a separate one), a magic licence (to practise), a spell-weapon licence (one named combat spell), a technomancer registration, an occupational licence (doctor, private investigator). Each licence is tied to one SIN.
- **Fake SIN**: Avail (Rating x 3)F, cost Rating x 2,500¥. **Fake licence**: Avail (Rating x 3)F, Rating x 200¥.

| Fake rating | What it holds up to |
|---|---|
| 1 | a random nobody; the picture barely matches |
| 2 | a rough match to the bearer |
| 3 | a good match, but the supporting records look made up |
| 4 | a casual check finds nothing wrong |
| 5 | a good fit; the biometrics on file are a real person's, with samples to match |
| 6 | a whole alternate life, with history and records |

**Checking an ID**: the scanner (or the officer's system) rolls its device rating x 2 against a threshold equal to the fake's rating. Roll it in the tray, `secret: true` if you like.
- **Fewer hits than the rating**: it passes.
- **Hits equal the rating**: something looks odd. The operator may hold the bearer and look closer.
- **More hits**: the fake is burned. The system reports it, and the operator acts on it.
- A burned SIN fails every later check in that country. Elsewhere it may still work, at your call. A licence on a burned SIN is burned with it.

**Verification levels** (how hard the place checks; use it as the device rating's meaning):

| Level | Checked |
|---|---|
| 1 | that the bearer has a SIN at all |
| 2 | basic records with one cross-check |
| 3 | records plus outside data sources |
| 4 | all records; biometrics taken on the spot |
| 5 | full records; biometrics compared with a stored sample |
| 6 | everything, several biometric samples, outside data |

## Noticing and hiding gear (Core p.419)

- **Noticing**: Perception + Intuition [Mental] plus the item's Concealability modifier (below). One hit spots it.
- **Hiding it on purpose**: opposed Palming + Agility [Physical] against the searcher's Perception + Intuition [Mental], with the same modifier.
- **Pat-down**: the searcher uses Agility [Physical] instead of Intuition; negative Concealability modifiers are halved and positive ones doubled.

| Modifier | Items |
|---|---|
| -6 | RFID tag, bug, microdrone, contact lenses |
| -4 | hold-out pistol, monowhip, commlink, glasses, credstick, chips, ammo clip, sequencer, autopicker, lockpicks |
| -2 | knife, sap, light pistol, cyberdeck, rigger console, jammer, minidrone, flash-pak, microgrenade |
| 0 | heavy pistol, folded machine pistol, grenade, goggles, ammo drum, club, extendable baton |
| +2 | SMG, medkit, small drone, stun baton |
| +4 | sword, sawed-off shotgun, bullpup rifle |
| +6 | katana, shotgun, assault rifle, sport rifle, crossbow |
| +8 | sniper rifle, bow, grenade launcher, medium drone |
| +10 | machine gun, rocket launcher, staff, claymore, a body |

A concealable holster gives -1 more.

## Carrying (Core p.420)

- A runner carries Strength x 10 kg freely. To carry more, roll Strength + Body; each hit adds 10 kg.
- **Encumbrance**: for each 15 kg, or part, over that load, -1 Physical limit (minimum 1).
- Armor encumbrance (stacking helmets and shields over Strength) is in `combat.md`.

## Wireless and device ratings (Core p.420-421)

- Many items have a **wireless bonus** that works only while they are on the Matrix. Switching wireless on or off is a Free Action.
- When Noise (`matrix.md`) is above an item's device rating, its wireless bonus stops.
- Wireless items can be hacked; running them off-line is the safe choice and loses the bonus.
- Device ratings (Core p.421): 1 simple (appliances, public terminals); 2 average (personal electronics, basic cyberware, ordinary vehicles, drones, weapons, home security); 3 smart (security vehicles, alphaware, corporate security devices); 4 advanced (high-end devices, betaware, military vehicles and security); 5 cutting edge (deltaware, credsticks, black-ops gear); 6 bleeding edge (experimental devices, spacecraft). Hostile devices met in play: `opposition.md`, Matrix security.
- **Throwback**: a device with no wireless at all; it can't be hacked over the air and gets no wireless bonus. Stripping wireless from a device: Hardware + Logic [Mental] (8, 10 minutes) extended test.
- **Incompatible items** (Core p.421): if either item says the two are incompatible, only one of them works at a time; the runner picks which.

## Lifestyles (Core p.369-371)

| Lifestyle | ¥ a month |
|---|---|
| Luxury | 100,000+ |
| High | 10,000 |
| Middle | 5,000 |
| Low | 2,000 |
| Squatter | 500 |
| Street | 0 |
| Hospitalized | 500 a day (1,000 for intensive care) |

- **Metatypes**: trolls pay double; dwarfs pay +20%. Gear not sized for a dwarf or troll gives -2 dice (-4 when a dwarf uses troll gear, or the other way round) (Core p.420; errata).
- **Options**:
  - Special work area +1,000¥: +2 to the limit for one named skill while working there.
  - Extra secure +20%: the area's response rating is one step better (`opposition.md`).
  - Obscure or hard to find +10%: -2 dice to Sneaking tests near the home, for anyone but the owner.
  - Cramped -10%: -2 to Logic-based limits there (minimum 1).
  - Dangerous area -20%: the area's response rating is one step worse.
- **Sharing**: one lifestyle for a group costs +10% per extra person. One of them is the tenant of record.
- **Buying for good**: 100 months' cost, then no rent. **Selling** a Middle or better lifestyle that was bought: 2D6 x 10% of the price, over a couple of months; 1D6 x 10% in a hurry or without a SIN.
- **Missed rent**: each month it is not paid, roll 1D6. Higher than the number of months in a row unpaid: the landlord waits. Equal or lower: evicted. The runner loses a second home outright, or drops one lifestyle level, and may keep the debt.

Health care, DocWagon contracts and patches are under Medical below.

## Weapons: melee (Core p.422-424)

Acc, Reach, DV, AP, Avail, Cost.

- Knife: 5, -, (STR+1)P, -1, -, 10¥
- Combat knife: 6, -, (STR+2)P, -3, 4, 300¥
- Sword: 6, 1, (STR+3)P, -2, 5R, 500¥
- Katana: 7, 1, (STR+3)P, -3, 9R, 1,000¥
- Combat axe: 4, 2, (STR+5)P, -4, 12R, 4,000¥
- Club: 4, 1, (STR+3)P, -, -, 30¥
- Extendable baton: 5, 1, (STR+2)P, -, 4, 100¥
- Staff: 6, 2, (STR+3)P, -, 3, 100¥
- Stun baton: 4, 1, 9S(e), -5, 6R, 750¥ (10 charges)
- Knucks: Physical limit, -, (STR+1)P, -, 2R, 100¥ (Unarmed)
- Shock gloves: Physical, -, 8S(e), -5, 6R, 550¥ (Unarmed)
- Monofilament whip: 5 (7), 2, 12P, -8, 12F, 10,000¥ (Exotic Melee). A glitch tangles it; a critical glitch hits the wielder.
- Others (pole arm, sap, snap-blades, survival knife, telescoping staff): Core p.422-424.

**Electrical damage** (Core p.170-171): if it does damage, the target is at -1 die to all actions and defence (not soak) for a Combat Turn and loses 5 from the Initiative Score at once; it is resisted with Armor plus Nonconductivity. Full rule: `combat.md`.

## Weapons: bows, crossbows, thrown (Core p.423-424)

- **Bow** (rated 1-10): Acc 6, DV (Rating+2)P, AP -(Rating / 4, rounded down), Avail Rating, Rating x 100¥. -3 dice for each point the user's Strength is below the rating. Arrows Rating x 2¥.
- **Crossbows**, ammo 4(m): light 7, 5P, -1, Avail 2, 300¥; medium 6, 7P, -2, 4R, 500¥; heavy 5, 10P, -3, 8R, 1,000¥.
- **Throwing knife**: Physical limit, (STR+1)P, -1, 4R, 25¥. A runner can ready Agility / 2 of them as one action.
- Injection arrows and bolts deliver their dose only if at least 1 box gets through the soak.

## Weapons: firearms (Core p.424-431)

Acc, DV, AP, Mode, RC, Ammo, Avail, Cost. A dash means none.

Common guns only; every other gun's line is on the page cited.

**Taser**: Defiance EX Shocker 4, 9S(e), -5, SS, -, 4(m), -, 250¥ (in melee: Acc 3, 8S(e)). Yamaha Pulsar: Core p.424.

**Hold-outs** (Core p.425): Streetline Special 4, 6P, -, SA, -, 6(c), 4R, 120¥ (-2 to spot it with a MAD). Tiffani Needler 5, 8P(f), +5, SA, -, 4(c), 5R, 1,000¥.

**Light pistols** (Core p.425): Colt America L36 7, 7P, -, SA, -, 11(c), 4R, 320¥. Fichetti Security 600 6 (7), 7P, -, SA, (1), 30(c), 6R, 350¥. Ares Light Fire 70 7, 6P, -, SA, -, 16(c), 3R, 200¥.

**Heavy pistols** (Core p.426): Ares Predator V 5 (7), 8P, -1, SA, -, 15(c), 5R, 725¥. Browning Ultra-Power 5 (6), 8P, -1, SA, -, 10(c), 4R, 640¥. Ruger Super Warhawk 5, 9P, -2, SS, -, 6(cy), 4R, 400¥. Remington Roomsweeper 4, 7P, -1, SA, -, 8(m), 6R, 250¥ (with flechettes 9P(f), +4).

**Machine pistols** (Core p.427): Ceska Black Scorpion 5, 6P, -, SA/BF, (1), 35(c), 6R, 270¥. Steyr TMP 4, 7P, -, SA/BF/FA, -, 30(c), 8R, 350¥.

**SMGs** (Core p.427-428): Uzi IV 4 (5), 7P, -, BF, (1), 24(c), 4R, 450¥. Colt Cobra TZ-120 4 (5), 7P, -, SA/BF/FA, 2 (3), 32(c), 5R, 660¥. HK-227 5 (7), 7P, -, SA/BF/FA, (1), 28(c), 8R, 730¥. Ingram Smartgun X 4 (6), 8P, -, BF/FA, 2, 32(c), 6R, 800¥.

**Assault rifles** (Core p.428): AK-97 5, 10P, -2, SA/BF/FA, -, 38(c), 4R, 950¥. FN HAR 5 (6), 10P, -2, SA/BF/FA, 2, 35(c), 8R, 1,500¥. Ares Alpha 5 (7), 11P, -2, SA/BF/FA, 2, 42(c), 11F, 2,650¥ (built-in grenade launcher: Acc 4 (6), SS, 6(c)).

**Sniper rifles** (Core p.428-429): Ruger 100 6, 11P, -3, SA, (1), 8(m), 4R, 1,300¥. Remington 950 7, 12P, -4, SS, -, 5(m), 4R, 2,100¥. Ares Desert Strike 7, 13P, -4, SA, (1), 14(c), 10F, 17,500¥.

**Shotguns** (Core p.429): Defiance T-250 4, 10P, -1, SS/SA, -, 5(m), 4R, 450¥ (sawed-off: 9P, Concealability +4). Enfield AS-7 4 (5), 13P, -1, SA/BF, -, 10(c) or 24(d), 12F, 1,100¥. Choke settings and flechette spread: `combat.md`.

**Dart guns** (Core p.429): Parashield dart pistol 5, SA, 5(c), 4R, 600¥; dart rifle 6, SA, 6(m), 6R, 1,200¥. Damage is the drug's or toxin's (`hazards.md`), with the injection rule above.

**Machine guns** (Core p.430; Heavy Weapons; always double the recoil left over after RC): Ingram Valiant 5 (6), 9P, -2, BF/FA, 2 (3), 50(c) or 100(belt), 12F, 5,800¥. Medium and heavy guns: Core p.430.

**Launchers** (Core p.430-431; Heavy Weapons; always double the recoil left over after RC): Ares Antioch-2 grenade launcher 4 (6), by grenade, SS, 8(m), 8F, 3,200¥. Aztechnology Striker 5, by rocket, SS, 1(ml), 10F, 1,200¥. Other launchers and assault cannons: Core p.430-431.

## Accessories (Core p.431-433)

Mount, Avail, Cost. A firearm has top, barrel and underbarrel mounts (pistols and SMGs only top and barrel; hold-outs none). Built-in accessories take no mount.

- Smartgun system: internal adds +2 (R) to Avail and doubles the weapon's cost; external top or under, 4R, 200¥. With a smartlink (glasses, goggles, contacts or cybereyes): +2 Accuracy, and wireless +1 die with a smartlink in gear or +2 dice with an implanted one. Also changes mode and ejects the clip by thought.
- Laser sight: top or under, 2, 125¥. +1 Accuracy (not with a smartlink); wireless +1 die.
- Imaging scope: top, 2, 300¥ (magnification and vision upgrades go in it).
- Silencer or suppressor: barrel, 9F, 500¥. -4 to Perception to notice the shot. Not on revolvers or shotguns.
- Gas-vent system: barrel, (Rating x 3)R, Rating x 200¥. RC equal to its rating (1-3).
- Shock pad: -, 2, 50¥. RC 1.
- Bipod: under, 2, 200¥. RC 2 when set up. Tripod: under, 4, 500¥, RC 6. Gyro mount: -, 7, 1,400¥, cancels up to 6 recoil and movement penalties.
- Periscope: top, 3, 70¥. Shoot round a corner at -2 (wireless -1).
- Airburst link: -, 6R, 600¥. With wireless on (launcher and grenades) and the wireless trigger used, each net hit cuts a launched grenade's scatter by 2 m instead of 1.
- Concealable holster: 2, 150¥ (-1 Concealability). Quick-draw holster: 4, 175¥. Hidden arm slide: 4R, 350¥.
- Smart firing platform: 12F, 2,500¥ (a remote gun mount, Core p.433).
- Spare clip: 4, 5¥. Speed loader: 2, 25¥.

## Ammunition (Core p.433-434)

DV and AP changes to the gun's line, Avail, Cost per 10 rounds.

- Regular: -, -, 2R, 20¥
- APDS: +0, -4, 12F, 120¥
- Explosive: +1, -1, 9F, 80¥. On a critical glitch the round misfires: the shot misses, the shooter resists the shot's own DV, and the gun is destroyed.
- Flechette: +2, +5, 6R, 65¥
- Gel: Stun, +1, 2R, 25¥. The target's Physical limit is -2 against knockdown.
- Hollow point: +1, +2, 4F, 70¥
- Stick-n-Shock: DV becomes (base -2)S(e), AP is -5 whatever the gun, 6R, 80¥
- Tracer: 6R, 60¥. Full-auto guns only (loaded as every third round). +1 Accuracy when more than one round is fired in an Action Phase; stacks with a laser sight, not with a smartgun.
- Injection darts: 4R, 75¥ (dose needs 1 net hit on an unarmored target, 3 on an armored one)
- Taser darts: 3, 50¥. Assault cannon rounds: 12F, 400¥.

## Grenades, rockets, explosives (Core p.434-436)

DV, AP, Blast, Avail, Cost. Throwing and scatter: `combat.md`.

- Flash-bang: 10S, -4, 10 m radius, 6R, 100¥
- Flash-pak: no damage; -4 to attacks by anyone facing it (flare compensation reduces this). 4, 125¥.
- Fragmentation: 18P(f), +5, -1/m, 11F, 100¥
- High explosive: 16P, -2, -2/m, 11F, 100¥
- Gas: 10 m radius, Avail 2 + the chemical's, 40¥ + the chemical (`hazards.md`)
- Smoke: 10 m radius, 4R, 40¥. Thermal smoke (also blocks thermographic vision): 6R, 60¥.
- Clouds last about 4 Combat Turns outdoors, longer indoors.
- **Booby trap**: rig a grenade to a tripwire with Demolitions + Logic (8), one Complex Action per roll.
- **Rockets**: anti-vehicle 24P, -4 (-10 against vehicles), -4/m, 18F, 2,800¥; fragmentation 23P(f), +5, -1/m, 12F, 2,000¥; high explosive 21P, -2, -2/m, 18F, 2,100¥. Missiles: the rocket plus Avail +4 and sensor rating x 500¥. Both arm only after 10 m of flight.
- **Explosives**: commercial (rating 5) 8R, 100¥ per kg; foam (rating 6-25) 12F, Rating x 100¥ per kg; plastic (rating 6-25) 16F, Rating x 100¥ per kg; detonator cap 8R, 75¥.
  - Planting: Demolitions + Logic [Mental]. DV = (rating + hits) x the square root of the kilograms, rounded down.
  - Blast loses 2 DV a metre, or 1 a metre along a shaped (directional) charge.
  - A charge attached directly to the target halves the target's armor; otherwise AP -2.
  - A destroyed barrier throws fragments: DV is the explosive's DV minus the barrier's Structure, Blast -1 a metre. Barrier rules: `hazards.md` (Core p.197-198).

## Armor (Core p.436-438)

One Armor rating, added to Body for the soak. Only the best main piece counts; pieces with `+n` (helmet, shield) add to it. Bone lacing, dermal plating, orthoskin and cyberlimb armor stack with worn armor.

- Clothing 0 (20¥ to 100,000¥); real or synth leather 4, 200¥
- Armor clothing 6, 2, 450¥
- Armor vest 9, 4, 500¥
- Lined coat 9, 4, 900¥
- Urban Explorer jumpsuit 9, 8, 650¥
- Chameleon suit 9, 10R, 1,700¥ (camouflage effect: Core p.437)
- Actioneer business clothes 8, 8, 1,500¥
- Armor jacket 12, 2, 1,000¥
- Full body armor 15, 14R, 2,000¥; full helmet +3, 500¥ (with chemical seal: Avail +6, +6,000¥; environmental adaptation +1,000¥)
- Helmet +2, 2, 100¥
- Ballistic shield +6, 12R, 1,200¥; riot shield +6, 10R, 1,500¥ (a 9S(e) shock on contact). A shield in the way costs -1 Physical limit.

**Mods** use Capacity equal to the armor's rating: chemical protection, fire resistance, insulation and nonconductivity [Rating], 6, Rating x 250¥ each (add their rating against that kind of damage); chemical seal [6], 12R, 3,000¥ (full body armor with helmet only; a Complex Action to seal; full immunity to contact and inhalation vectors for up to an hour of air); shock frills [2], 6R, 250¥ (electricity damage to anyone touching the wearer, who can also attack with them using Unarmed Combat; 10 charges; damage: Core p.438); thermal damping [Rating], 10R, Rating x 500¥ (+Rating to the limit of Sneaking against thermal vision and heat sensors; wireless also +Rating dice).

## Electronics (Core p.438-442)

**Commlinks** (Core p.438): Device Rating, Avail, Cost. Meta Link 1, 2, 100¥. Renraku Sensei 3, 6, 1,000¥. Hermes Ikon 5, 10, 3,000¥. Fairlight Caliban 7, 14, 8,000¥. Others between them: Core p.438. Sim module +100¥ (needed for VR); hot-sim upgrade +4F, +250¥.

**Cyberdecks** (Core p.439): Device Rating, array (Attack, Sleaze, Data Processing, Firewall as the decker assigns), programs at once, Avail, Cost.

| Deck | DR | Array | Prog | Avail | Cost |
|---|---|---|---|---|---|
| Erika MCD-1 | 1 | 4 3 2 1 | 1 | 3R | 49,500¥ |
| Hermes Chariot | 2 | 5 4 4 2 | 2 | 6R | 123,000¥ |
| Novatech Navigator | 3 | 6 5 4 3 | 3 | 9R | 205,750¥ |
| Sony CIY-720 | 4 | 7 6 5 4 | 4 | 12R | 345,000¥ |
| Shiawase Cyber-5 | 5 | 8 7 6 5 | 5 | 15R | 549,375¥ |
| Fairlight Excalibur | 6 | 9 8 7 6 | 6 | 18R | 823,250¥ |

Other decks: Core p.439. Rigger command consoles: Core p.266 and `rigging.md`.

**Accessories**: AR gloves 150¥; biometric reader 4, 200¥; subvocal microphone 4, 50¥ (-4 to overhear the user); trodes 70¥ (VR without a datajack); simrig 12, 1,000¥; satellite link 6, 500¥; trid projector 200¥.

**Communications and countermeasures**: bug scanner (Rating)R, Rating x 100¥ (Electronic Warfare + Logic [Rating] within 20 m; a silent device resists with Logic + Sleaze; any net hit finds it; wireless, the rating may replace the skill); data tap 6R, 300¥; headjammer Rating R, Rating x 150¥; area jammer (Rating x 3)F, Rating x 200¥ (Noise equal to its rating, -1 for every 5 m from it); directional jammer (Rating x 2)F, Rating x 200¥ (-1 Noise per 20 m along the beam); micro-transceiver 2, 100¥; tag eraser 6R, 450¥ (10 boxes of Matrix damage to a device touched; fries RFID); white noise generator Rating, Rating x 50¥ (-Rating to Perception to overhear).

**Software**: common program 80¥; hacking program 4R, 250¥ (Core p. 246; the gear table on p. 442 prints 6R, see the Rulings in `matrix.md`; effects there too); agent rating 1-3 (Rating x 3), Rating x 1,000¥, rating 4-6 (Rating x 3), Rating x 2,000¥; autosoft (Rating x 2), Rating x 500¥ (`rigging.md`); datasoft 4, 120¥; mapsoft 4, 100¥; shopsoft 4, 150¥; tutorsoft Rating, Rating x 400¥. Skillsofts: activesoft 8, Rating x 5,000¥; knowsoft 4, Rating x 2,000¥; linguasoft 2, Rating x 1,000¥. A skillsoft replaces the skill at its rating; no Edge with it; it needs a skilljack (activesofts also skillwires).

**Credsticks** (Core p.442): standard holds up to 5,000¥ (5¥); silver 20,000¥ (20¥); gold 100,000¥ (Avail 5, 100¥); platinum 500,000¥ (10, 500¥); ebony 1,000,000¥ (20, 1,000¥). A certified credstick carries no owner's name.

## Tools, sensors, security and break-in gear (Core p.443-448)

- **Tools** for one skill (Core p.443): kit 500¥ (carried); shop 8, 5,000¥ (a van or room); facility 12, 50,000¥ (a building). Without the right tools, the GM may forbid the test or set -dice.
- **Optics** (Capacity = rating): binoculars Capacity x 50¥; camera Capacity x 100¥; contacts 6, Capacity x 200¥; glasses Capacity x 100¥; goggles Capacity x 50¥; monocle Capacity x 120¥; endoscope 8, 250¥; mage sight goggles 12R, 3,000¥ (an optical lens on a 10-30 m flexible cable). Optical (not electronic) devices let a magician get line of sight for a spell from cover, at -3 dice; optical devices take no vision mods.
- **Vision mods** [Capacity]: image link [1] 25¥; low-light [1] +4, 500¥; flare compensation [1] +1, 250¥; thermographic [1] +6, 500¥; smartlink [1] +4R, 2,000¥; vision enhancement [Rating] (add the rating to the limit of visual Perception), Rating x 500¥; vision magnification [1] +2, 250¥.
- **Audio** (headphones and the like): audio enhancement [Rating] (Rating to the limit of hearing Perception), Rating x 500¥; select sound filter [Rating], Rating x 250¥; spatial recognizer [2] +4, 1,000¥.
- **Sensors** (Core p.446): a sensor array (rating 2-8, Rating x 1,000¥) or a single sensor (Rating x 100¥). Its housing caps the rating: an RFID tag or headware holds 2, a handheld 3, a drone up to its size, a building 8. With an array a runner may use Electronic Warfare instead of Perception, the rating as the limit.
- **Locks** (Core p.447): key lock rating, Rating x 10¥; maglock rating, Rating x 100¥; keypad or cardreader +50¥; anti-tamper circuits +Rating Avail, +Rating x 250¥; biometric reader +4, +200¥. How runners beat them: `opposition.md`, physical security.
- **Restraints**: metal 20¥ (Armor 16, Structure 2); plasteel 6R, 50¥ (Armor 20, Structure 2); plastic ties 5¥ for 10 (Armor 6, Structure 1); containment manacles 6R, 250¥.
- **Break-in**: autopicker 8R, Rating x 500¥ (how it helps: `opposition.md`, locks); lockpick set 4R, 250¥; maglock passkey (Rating x 3)F, Rating x 2,000¥; sequencer (Rating x 3)F, Rating x 250¥; keycard copier 8F, Rating x 600¥; cellular glove molder 12F, Rating x 500¥; crowbar 20¥ (doubles Strength when forcing); miniwelder 2, 250¥ (DV 25 against a barrier; fuel 80¥); monofilament chainsaw 8, 500¥ (8P, AP -6, doubled against barriers); thermite burning bar 16R, 500¥ (30P fire against barriers); glue sprayer 2, 150¥; glue solvent 2, 90¥.
- **Survival**: climbing gear 200¥ (+2 dice to climb, `skills.md`); gas mask 200¥ (immune to inhalation vectors); respirator 4, Rating x 50¥ (+Rating to resist inhaled toxins); chemsuit (Rating x 2), Rating x 150¥; diving gear 6, 2,000¥; gecko tape gloves 12, 250¥; survival kit 200¥; grapple gun 8R, 500¥ (Acc 3, 7S, AP -2; Core p.449); micro flare launcher 175¥.

## Medical (Core p.450-451)

- **Medkit** (rating 1-6): Rating, Rating x 250¥. Adds its rating to the First Aid limit; wireless also adds its rating as dice, or it works on its own with Rating x 2 dice. Restock after Rating uses: supplies 100¥.
- **Biomonitor** 3, 300¥. **Disposable syringe** 3, 10¥.
- **Patches** (Core p.451):
  - Antidote: Rating, Rating x 50¥. +Rating dice to toxin resistance tests made within 20 minutes after it is applied.
  - Chem patch: 6, 200¥ (carries a drug or toxin; `hazards.md`).
  - Stim: Rating x 2, Rating x 25¥. Removes Rating boxes of Stun for Rating x 10 minutes; then the runner takes Rating + 1 Stun, unresisted.
  - Tranq: Rating x 2, Rating x 20¥. Rating Stun, resisted with Body only.
  - Trauma: 6, 500¥. A dying patient rolls Body to stabilise as if given First Aid; wireless, it works without the roll.
- **DocWagon contracts** (yearly): basic 5,000¥; gold 25,000¥; platinum 50,000¥; super-platinum 100,000¥. They promise a crew within 10 minutes or the call is free. Extra fees: resuscitation 5,000¥, a high-threat response 5,000¥, 20,000¥ if a crew member dies. Gold: one free resuscitation a year and half-price high-threat fees. Platinum: four free resuscitations and free high-threat responses. Super-platinum: five, and no fee for dead crew. The client wears a biomonitor tag or band that calls for help and guides the crew in. DocWagon will not go onto extraterritorial corporate or government ground without that owner's permission.
- Healing itself: `hazards.md`.

## Augmentations (Core p.451-461)

- **Essence**: take the cost off the runner's Essence. A magician, adept or technomancer loses 1 Magic (or Resonance) and 1 from its maximum for each point, or part of a point, of Essence lost (`magic.md`). Lost Essence never returns.
- **Capacity** `[n]`: the item fits into a host (a cybereye, cyberlimb, cyberear) and costs that much Capacity instead of Essence. Only one of the two costs applies.
- **Grades** (multiply the item's Essence and cost, add to its Avail):

| Grade | Essence | Avail | Cost |
|---|---|---|---|
| Used | x 1.25 | -4 | x 0.75 |
| Standard | x 1 | - | x 1 |
| Alphaware | x 0.8 | +2 | x 1.2 |
| Betaware | x 0.7 | +4 | x 1.5 |
| Deltaware | x 0.5 | +8 | x 2.5 |

At creation only used, standard and alphaware. Add-ons in a host have the host's grade.

- **Surgery** (after creation): the patient takes Essence cost x 3 boxes on both the Physical and the Stun monitor, never into overflow. They heal normally. A street doc or clinic is a contact or a Lifestyle matter; a bad clinic is a complication.
- **Augmented attributes** (Core p.94): augmentations can add at most +4 to any one attribute. Many boosts to the same thing are incompatible (Core p.421): muscle replacement with muscle augmentation or toner, bone lacing with bone density augmentation, dermal plating with orthoskin. Wired reflexes, reaction enhancers and the synaptic booster combine with no other Reaction or Initiative boost; the one exception is wired reflexes with reaction enhancers when both have wireless on, which may then go past +4 Reaction together.
- Sheet: `Wired reflexes 1 (Ess 2); Cybereyes 2 (low-light, smartlink)`. The Attributes line shows the value in use; the natural value goes in the implant's entry (`Wired reflexes 1 (Reaction 4 natural)`, see `characters.md`). Recompute Initiative, limits and boxes.

**Headware** (Essence, Avail, Cost):
- Datajack 0.1, 2, 1,000¥ (wireless: Noise reduction 1). Commlink 0.2 [2], -, 2,000¥ + the commlink (sim module included).
- Implanted cyberdeck 0.4, 5R, 5,000¥ + the deck. Data lock 0.1.
- Control rig: rating 1 Ess 1, 5R, 43,000¥; rating 2 Ess 2, 10R, 97,000¥; rating 3 Ess 3, 15R, 208,000¥. Effects in `rigging.md`.
- Skilljack Rating x 0.1, Rating x 2, Rating x 20,000¥. Total ratings of skillsofts run at once: Rating x 2 (wireless x 3).
- Olfactory booster 0.2, Rating x 3, Rating x 4,000¥ (+Rating to smell Perception).
- Voice modulator 0.2, (Rating x 3)F, Rating x 5,000¥ (+Rating to impersonation; beats voice locks, see `opposition.md`).
- Cortex bomb: kink 12F, 10,000¥; microbomb 16F, 25,000¥; area bomb 20F, 40,000¥ (no Essence; a story hook).

**Eyeware**: cybereyes rating 1 (Ess 0.2, Capacity 4, Avail 3, 4,000¥), rating 2 (0.3, 8, 6, 6,000¥), rating 3 (0.4, 12, 9, 10,000¥), rating 4 (0.5, 16, 12, 14,000¥), each with an image link built in. Add-ons [Capacity] or Essence 0.1: flare compensation [1] 1,000¥; low-light [2] 1,500¥; thermographic [2] 1,500¥; smartlink [3] 8R, 4,000¥ (Essence 0.2 alone); vision enhancement [Rating] Rating x 3, Rating x 4,000¥; vision magnification [2] 2,000¥; retinal duplication [1] 16F, Rating x 20,000¥; ocular drone [6] 6,000¥.

**Earware**: cyberears rating 1-4 (Ess 0.2-0.5, Capacity 4-16, Avail 3-12, 3,000¥-11,000¥). Add-ons: audio enhancement [Rating] Rating x 4,000¥; balance augmenter [4] 8, 8,000¥; damper [1] 6, 2,250¥ (effects: Core p.453-454); select sound filter [Rating] Rating x 3,500¥; sound link 1,000¥; spatial recognizer [2] 8, 4,000¥.

**Bodyware**:
- Wired reflexes: rating 1 Ess 2, 8R, 39,000¥; rating 2 Ess 3, 12R, 149,000¥; rating 3 Ess 5, 20R, 217,000¥. +Rating Reaction and +Rating Initiative dice. Switching on: a Complex Action, wireless a Simple.
- Reaction enhancers Rating x 0.3, (Rating x 5)R, Rating x 13,000¥: +Rating Reaction (rating 1-3). Not with wired reflexes unless both are wireless (above).
- Muscle replacement Rating x 1, (Rating x 5)R, Rating x 25,000¥: +Rating Strength and Agility (rating 1-4).
- Dermal plating Rating x 0.5, (Rating x 4)R, Rating x 3,000¥: +Rating Armor (rating 1-6).
- Bone lacing: plastic 0.5, 8R, 8,000¥ (+1, unarmed (STR+1)P); aluminum 1, 12R, 18,000¥ (+2, (STR+2)P); titanium 1.5, 16R, 30,000¥ (+3, (STR+3)P). The bonus adds to Body for damage resistance and to Armor.
- Skillwires Rating x 0.1, Rating x 4, Rating x 20,000¥.
- Smuggling compartment 0.2 [2], 6, 7,500¥; fingertip compartment 0.1 [1], 4, 3,000¥; internal air tank 0.25 [3], Rating, Rating x 4,500¥; implanted grapple gun 0.5 [4], 8, 5,000¥.

**Cyberlimbs** (Core p.455-457): base Strength and Agility 3 each; each point above 3 at purchase is +1 Avail and +5,000¥. Each cyberlimb adds 1 box to the Physical monitor (hands and feet don't count; other partial limbs count half). A limb's Strength and Agility rise only through customising and limb enhancements, never other 'ware. Unarmed with a cyberlimb: (STR)P. When one limb leads a test (a punch with the cyberarm), use that limb's attribute; otherwise use the average of all the limbs involved, natural or cyber.

| Limb | Obvious (Ess, Cap, Avail, ¥) | Synthetic (Ess, Cap, Avail, ¥) |
|---|---|---|
| Full arm | 1, 15, 4, 15,000 | 1, 8, 4, 20,000 |
| Full leg | 1, 20, 4, 15,000 | 1, 10, 4, 20,000 |
| Hand or foot | 0.25, 4, 2, 5,000 | 0.25, 2, 2, 6,000 |
| Torso | 1.5, 10, 12, 20,000 | 1.5, 5, 12, 25,000 |
| Skull | 0.75, 4, 16, 10,000 | 0.75, 2, 16, 15,000 |

Lower arms and legs: Core p.456. Limb enhancements: Agility or Strength [Rating], (Rating x 3)R, Rating x 6,500¥; Armor [Rating], Rating x 5, Rating x 3,000¥. Cyberlimb accessories: Core p.456-457.

**Implant weapons** (Unarmed Combat for blades; Essence, Capacity, Avail, Cost):
- Hand razors 0.2 [2], 8F, 1,250¥: (STR+1)P, AP -3.
- Hand blade 0.25 [2], 10F, 2,500¥: (STR+2)P, AP -2.
- Spurs 0.3 [3], 12F, 5,000¥: (STR+3)P, AP -2.
- Shock hand 0.25 [4], 8R, 5,000¥: 9S(e), AP -5.
- Cyberguns (the gun's own line, Core p.458): hold-out 0.1 [2], 8R, 2,000¥; light pistol 0.25 [4], 10R, 3,900¥; machine pistol 0.5 [6], 12R, 3,500¥; heavy pistol 0.5 [6], 12R, 4,300¥; SMG 1 [8], 12R, 4,800¥; shotgun 1.25 [10], 12R, 8,500¥; grenade launcher 1.5 [15], 20F, 30,000¥.

**Bioware** (Core p.459-461; Essence, Avail, Cost):
- Muscle augmentation Rating x 0.2, (Rating x 5)R, Rating x 31,000¥: +Rating Strength.
- Muscle toner Rating x 0.2, (Rating x 5)R, Rating x 32,000¥: +Rating Agility.
- Orthoskin Rating x 0.25, (Rating x 4)R, Rating x 6,000¥: +Rating Armor.
- Bone density augmentation Rating x 0.3, Rating x 4, Rating x 5,000¥: +Rating Body for damage resistance only; unarmed (STR + Rating - 1)P. Not with bone lacing.
- Synaptic booster Rating x 0.5, (Rating x 6)R, Rating x 95,000¥: +Rating Reaction and Initiative dice; combines with no other Reaction or Initiative boost.
- Adrenaline pump Rating x 0.75, (Rating x 6)F, Rating x 55,000¥ (Core p.459).
- Cat's eyes 0.1, 4, 4,000¥ (low-light vision). Enhanced articulation 0.3, 12, 24,000¥ (Core p.459).
- Platelet factories 0.2, 12, 17,000¥: whenever 2 or more boxes of Physical damage land, take 1 fewer. Pathogenic defense Rating x 0.1, Rating x 2, Rating x 4,500¥ (+Rating to resist disease); toxin extractor Rating x 0.2, Rating x 3, Rating x 4,800¥ (+Rating to resist toxins); tracheal filter Rating x 0.1, Rating x 3, Rating x 4,500¥ (+Rating to resist inhaled toxins) (`hazards.md`).
- Synthacardium Rating x 0.1, Rating x 4, Rating x 30,000¥ (+Rating dice on Athletics group tests). Tailored pheromones Rating x 0.2, (Rating x 4)R, Rating x 31,000¥ (+Rating dice on Acting and Influence group tests at talking range, and +Rating Social limit; no effect on magic). Symbiotes Rating x 0.2, Rating x 5, Rating x 3,500¥ (+Rating dice on healing tests; special food Rating x 200¥ a month, covered by High lifestyle). Skin pocket 0.1, 4, 12,000¥ (Concealability -10). Suprathyroid gland 0.7, 20R, 140,000¥ (+1 Agility, Body, Reaction and Strength; lifestyle +25%).
- Cultured: cerebral booster Rating x 0.2, Rating x 6, Rating x 31,500¥ (+Rating Logic); damage compensators Rating x 0.1, (Rating x 3)F, Rating x 2,000¥ (ignore Rating boxes when counting wound modifiers); mnemonic enhancer Rating x 0.1, Rating x 5, Rating x 9,000¥ (+Rating dice on Knowledge, Language and memory tests, +Rating Mental limit); pain editor 0.3, 18F, 48,000¥ (while on: no wound modifiers, stays awake with a full Stun monitor, +1 Willpower, -1 Intuition, -4 on touch Perception); reflex recorder 0.1, 10, 14,000¥ (+1 to one skill linked to a Physical attribute; not with skillwires); sleep regulator 0.1, 6, 12,000¥ (three hours of sleep a night).

## Magical gear (Core p.461; rules in `magic.md`)

Foci (Avail, Cost): enchanting (Force x 3)R, Force x 5,000¥; metamagic (Force x 3)R, Force x 9,000¥; power (Force x 4)R, Force x 18,000¥; qi (Force x 3)R, Force x 3,000¥; spell (Force x 3)R, Force x 4,000¥; spirit (Force x 3)R, Force x 4,000¥; weapon (Force x 4)R, Force x 7,000¥. Formulae: focus formula as the focus, a quarter of its cost; spell formula: combat 8R, 2,000¥; detection 4R, 500¥; health 4R, 500¥; illusion 8R, 1,000¥; manipulation 8R, 1,500¥. Magical lodge materials Force x 2, Force x 500¥. Reagents 20¥ a dram.

## Vehicles and drones (Core p.461-466; play in `rigging.md`)

| Number | Use |
|---|---|
| **Handling** | limit for manoeuvring tests; `on/off-road` |
| **Speed** | limit for raw-speed tests |
| **Accel** | how quickly it gains speed in a chase (`rigging.md`) |
| **Body**, **Armor** | soak; an attack whose DV after AP does not beat the Armor does nothing |
| **Pilot** | its own skill and Mental attributes when no one drives; a drone's device rating |
| **Sensor** | limit for its Perception |
| **Seats** | people; one seat holds 250 kg of cargo instead. Up to 150% of the seats can be crammed in, at -1 Handling and Speed. |

Boxes: vehicle 12 + Body / 2, drone 6 + Body / 2, rounded up; no Stun. **Mods**: rigger interface 4, 1,000¥; weapon mounts (up to Body / 3, rounded down): standard 8F, 2,500¥ (assault rifle or smaller, 250 rounds), heavy 14F, 5,000¥ (counts as two; any weapon, 500 belted rounds or Body rockets); manual operation +1 Avail, +500¥ (vehicles only). Mounts fire remotely over a 90° arc.

Handling, Speed, Accel, Body, Armor, Pilot, Sensor, Seats, Avail, Cost (a dash: legal):

- Harley-Davidson Scorpion (bike): 4/3, 4, 2, 8, 9, 1, 2, 1, -, 12,000¥
- Suzuki Mirage (racing bike): 5/3, 6, 3, 5, 6, 1, 2, 1, -, 8,500¥
- Ford Americar (sedan): 4/3, 3, 2, 11, 6, 1, 2, 4, -, 16,000¥
- Hyundai Shin-Hyung (sports sedan): 5/4, 6, 3, 10, 6, 1, 2, 4, -, 28,500¥
- GMC Bulldog Step-Van: 3/3, 3, 1, 16, 12, 1, 2, 6, -, 35,000¥
- Ares Roadmaster (armored transport): 3/3, 3, 1, 18, 18, 3, 3, 8, 8, 52,000¥
- Northrup Wasp (one-seat gunship helicopter): 5, 5, 3, 10, 8, 3, 3, 1, 12R, 86,000¥
- MCT Fly-Spy (mini, flier): 4, 3, 2, 1, 0, 3, 3, -, 8, 2,000¥
- Lockheed Optic-X2 (small, stealth flier; -3 dice to spot it): 4, 4, 3, 2, 2, 3, 3, -, 10, 21,000¥
- MCT-Nissan Roto-Drone (medium rotor): 4, 4, 2, 4, 4, 3, 3, -, 6, 5,000¥; counts Body +3 for mounts and mods
- GM-Nissan Doberman (medium, tracked, one standard mount): 5, 3, 1, 4, 4, 3, 3, -, 4R, 5,000¥
- Steel Lynx (large combat drone, one heavy mount): 5, 4, 2, 6, 12, 3, 3, -, 10R, 25,000¥

Other vehicles and drones (scooters, limousines, boats, subs, planes, rotorcraft, VTOL, micro- and large drones): Core p.462-466. Similar models with other brand names share the same numbers.

Sheet: `Van (Handling 3/3, Speed 3, Accel 1, Body 16, Armor 12, Pilot 1, Sensor 2, rigger interface)`.

## Job gear

A Mr. Johnson may lend gear, a vehicle or an ID for the job. It is lent, not given, and he may track it (`adventures.md`).
