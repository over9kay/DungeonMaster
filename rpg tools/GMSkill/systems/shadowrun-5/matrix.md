# Shadowrun – the Matrix

Open this when a runner hacks, a device is attacked, a host matters, or a technomancer acts. Source: the core's Matrix chapter (Core p. 214-259). Riggers, drones and RCCs are in `rigging.md`; it uses the marks, noise, biofeedback and dumpshock rules below. Keep Matrix scenes short and inside the same Combat Turn as everyone else: the hacker acts in their own Action Phases while the others shoot.

## The pieces (Core p. 218-219, 226-227, 234-237)

- **Icons**: each icon falls into one of six kinds: a **persona** (a user, an agent, IC, a sprite), a **device**, a **PAN** (a person's slaved devices shown as one icon; dangerous items such as a wireless gun show apart), a **file**, a **host**, or a **mark**.
- **Matrix attributes** (ASDF): **Attack**, **Sleaze**, **Data Processing**, **Firewall**. Every Matrix action belongs to one of them, and that attribute is the action's **limit**. Defence pools use a Mental attribute plus a Matrix attribute.
- **Devices** have a **Device Rating** (DR), Data Processing and Firewall; on most devices, commlinks included, both equal the DR (Core p. 222, 234). Decks and hosts have all four attributes.
- **Files** have no ratings; they defend with their owner's numbers (Core p. 227). A protection on a file has its own rating.
- **Who defends**: a defence that needs a Mental attribute uses the owner's, even when the owner is not paying attention. A device left alone (a door lock someone set and forgot) uses its DR for any Mental attribute it lacks (Core p. 237). A host and its IC use the Host Rating (Core p. 239 example).
- **One persona at a time**: a user's device icon becomes their persona. Moving the persona to another device means rebooting both (Core p. 235).

**Device Ratings** (Core p. 234): 1 general appliances, public terminals; 2 personal electronics, basic cyberware, ordinary vehicles, drones, weapons, home security; 3 security vehicles, alphaware, corporate security devices; 4 high-end gear, betaware, military vehicles and military security; 5 deltaware, credsticks, black-ops gear; 6 billion-nuyen prototypes, spacecraft.

**Matrix skills** (Core p. 226): Computer (using, editing, searching, perceiving), Cybercombat (wrecking and attacking), Electronic Warfare (signals: jamming, hiding, snooping), Hacking (sneaking past defences), Hardware (building and repairing devices), Software (writing code, data bombs, complex forms). The Resonance skills (Compiling, Decompiling, Registering) are for technomancers only. Skill details: `skills.md`.

## Cyberdecks and configuration (Core p. 227-228)

A deck has a DR, an **attribute array** of four numbers (not yet tied to ASDF), a **Programs** number (how many run at once; any number can be stored), a built-in sim module (a datajack or other DNI is enough for VR), a universal data port and a metre of cable.

- **At boot**, put each array number on one of the four attributes.
- **Reconfigure** (Free Action, only in your own Action Phase, not a Matrix action): either swap two attributes, or swap a running program for a stored one, or load a program into an empty slot, or unload one.

| Deck | DR | Array | Programs | Avail | Cost |
|---|---|---|---|---|---|
| Erika MCD-1 | 1 | 4 3 2 1 | 1 | 3R | 49,500¥ |
| Microdeck Summit | 1 | 4 3 3 1 | 1 | 3R | 58,000¥ |
| Microtrónica Azteca 200 | 2 | 5 4 3 2 | 2 | 6R | 110,250¥ |
| Hermes Chariot | 2 | 5 4 4 2 | 2 | 6R | 123,000¥ |
| Novatech Navigator | 3 | 6 5 4 3 | 3 | 6R | 205,750¥ |
| Renraku Tsurugi | 3 | 6 5 5 3 | 3 | 9R | 214,125¥ |
| Sony CIY-720 | 4 | 7 6 5 4 | 4 | 12R | 345,000¥ |
| Shiawase Cyber-5 | 5 | 8 7 6 5 | 5 | 15R | 549,375¥ |
| Fairlight Excalibur | 6 | 9 8 7 6 | 6 | 18R | 823,250¥ |

A commlink has no Attack or Sleaze and cannot run hacking programs; its owner can still take every Matrix action that needs no Attack or Sleaze limit, and Control Device with Data Processing as the limit. Commlinks need a sim module for VR (`gear.md`).

## User modes and Initiative (Core p. 229-230)

| Mode | Initiative | Notes |
|---|---|---|
| AR | physical Initiative and dice | sees the world; no biofeedback; if absorbed in the display, you may give -2 on Perception of the physical world |
| Cold-sim VR | Data Processing + Intuition + 3D6 | body limp, senses off; biofeedback is Stun |
| Hot-sim VR | Data Processing + Intuition + 4D6 | +2 dice on all Matrix actions; biofeedback is Physical; can be addictive like BTL (Core p. 413; `hazards.md`) |

- Initiative dice never go above 5D6.
- **Switch Interface Mode** is Simple. Changing mode mid-turn: the change in the Initiative attribute moves the score at once; extra dice are rolled and added, lost dice are rolled and subtracted (Core p. 160).
- **Unconscious in VR**: the device drops the user to AR, unless link-locked; then they stay online, helpless, and cannot defend (Core p. 229).
- Every mode can take every Matrix action; AR icons look slow inside hosts.

## Noise (Core p. 230-231)

Add the distance noise and every situation's noise, take off noise reduction; what stays positive is a **dice penalty on Matrix actions**. Noise never touches defence or resistance tests.

| Distance to the target | Noise |
|---|---|
| direct connection (any distance), or up to 100 m | 0 |
| 101 m to 1 km | 1 |
| to 10 km | 3 |
| to 100 km | 5 |
| beyond 100 km | 8 |

| Situation | Noise |
|---|---|
| dense foliage | 1 per 5 m |
| Faraday cage | no signal: the action cannot be made |
| fresh water | 1 per 10 cm |
| jamming | 1 per hit on the Jam Signals test (a jammer: its own rating, `gear.md`) |
| metal-laced earth or wall | 1 per 5 m |
| salt water | 1 per cm |
| spam zone or static zone | its rating |
| wireless negation (wallpaper, paint) | its rating |

| Rating | Spam zone | Static zone |
|---|---|---|
| 1 | city downtown | abandoned building |
| 2 | sprawl downtown | abandoned neighbourhood, barrens |
| 3 | major event, advertising blitz | rural area, abandoned underground, heavy rain or snow |
| 4 | commercial area in a city | wilderness, severe storm |
| 5 | commercial area in a sprawl | remote place with only satellite access |
| 6 | huge crowd, widespread emergency | remote enclosed place (cave, desert ruin) |

**Noise reduction** comes from Signal Scrub (2), an RCC's Noise Reduction (`rigging.md`) and gear (`gear.md`).

**Direct connection** (Core p. 232): a cable into the device's universal data port ignores all noise and all grid penalties. **Throwbacks** (devices without wireless) can only be reached this way.

## Grids (Core p. 220-221, 233-234)

- A grid is your Matrix provider. Default by lifestyle (Core p. 222): Low or less public grid; Middle a local grid; High a global grid of one of the Big Ten; Luxury any grid.
- **Public grid**: -2 dice on all Matrix actions, even inside a host.
- **Another grid**: -2 dice when your target is on a different grid from you, out on the grids (not inside a host).
- **Local grids** reach only within their area (Seattle's Emerald City only in Seattle). Global grids reach everywhere, up to 2,000 km above the Earth.
- **Hopping**: Grid Hop if you have access; otherwise Brute Force or Hack on the Fly against 4 dice (local grid) or 6 dice (global grid). Leave any host first.
- **GOD** (Grid Overwatch Division) and each grid's **demiGOD** watch for illegal actions; that is the Overwatch Score below.

## Spotting and running silent (Core p. 235-236, 241)

| Target | Not running silent | Running silent |
|---|---|---|
| within 100 m of your body | seen at once | opposed Computer + Intuition [Data Processing] v. Logic + Sleaze |
| beyond 100 m | Matrix Perception, the first hit spots it | as above |
| a host | seen at once, from anywhere | as above |

- Distance is from your meat body, wherever your icon is.
- An icon you hold a mark on, or own, is always spotted.
- Once spotted, it stays spotted, even if it then goes silent, until it succeeds at Hide against you, reboots or jacks out.
- **Running silent** (Simple to switch): -2 dice on all your own Matrix actions. To find a silent icon, first learn one is there (one hit of Matrix Perception asked "is anything silent within 100 m / in this host?"), then win the opposed test; a tie keeps it hidden. With several silent icons, the searcher gets one at random. Marks cannot run silent; any other object can.

## Marks and owners (Core p. 233, 236-237)

- A **mark** is an access key on an icon, visible only to its placer unless someone analyses the icon. Only personas place marks. At most **3 marks** per placer per icon.
- **Ways to place one**: be invited (Invite Mark), **Brute Force** (loud), **Hack on the Fly** (quiet).
- Marks last one Matrix session: a reboot deletes them, and convergence wipes all of them. They cannot be handed to anyone.
- **Owner**: every device, persona, host, file and IC has one owner. Owning counts as **4 marks** and always spots the icon. Owners can transfer ownership in about a minute. Stealing ownership of a device: Extended Hardware + Logic [Mental] (24, 1 hour); a glitch sends a report to the authorities. A file changes owner by copying it (the copy is yours) and deleting the original. Personas and hosts never change owner.
- **PAN** (Core p. 233): a commlink or deck slaves up to **DR x 3** devices. A slave defends with the higher of its own and its master's number, separately for each part of the pool (the owner's Willpower against its DR, the master's Firewall against its own). Not against an attacker using a direct connection. A mark on a slave also lands on the master, even when placed by cable. A failed Sleaze against a slave gives a mark only to the slave's owner, not to the master.
- **WAN**: devices slaved to a host, in any number. Inside the host, you count as directly connected to every device of its WAN. Only devices can be slaves; a WAN's master is always a host.

## Illegal actions and noticing hackers (Core p. 231, 236)

**Attack and Sleaze actions are illegal.** Every one adds to the Overwatch Score.

- **Attack succeeds**: the target knows it is attacked, but has not spotted you; it usually searches next, alerts its owner, and a host launches IC.
- **Attack fails**: each net hit the defender scored is **1 box of Matrix damage** on the hacker, with no resistance roll. The target does not notice.
- **Sleaze succeeds**: nothing shows.
- **Sleaze fails**: the target (a device's owner) gets **one free mark** on the hacker, so it spots them; the owner is told at once and a host launches IC. With 3 marks already, no new mark, but the alert still goes out.

Raise the public **Alarm** counter when an alert reaches someone who acts on it.

## Overwatch Score and convergence (Core p. 231-232, 247)

Keep it on the scene counter **Overwatch Score** (gmKept). Players never see it unless the rules let them.

- A fresh boot starts at 0. The first Attack or Sleaze action starts it.
- After **every Attack or Sleaze action**, success or failure, add the **hits the defender rolled**.
- **Time**: every 15 minutes after the score started, add **2D6** (roll with `secret: true`).
- **Check Overwatch Score** (a Sleaze action): on a success, reveal the score as it stood before the check (`counters: [{counter:'overwatch', reveal:true}]`), then hide it again and add the 6 dice's hits. **Baby Monitor** shows it all the time: leave it revealed while that runner runs it.
- **Rebooting your own device** (or persona) sets it to 0.
- Sanctioned users (G-men, security spiders, IC) never have a score.
- One counter per scene: keep a second hacker's score in your notes; never reveal an NPC's.

**Convergence at 40** out on the grid:
1. The demiGOD deals **12 DV Matrix damage**, resisted normally (DR + Firewall).
2. It forces a reboot: all the hacker's marks are gone; **dumpshock** if in VR.
3. It reports the physical location to the grid's owner and to the host they were in. Real security heads there. (Sneak keeps the location hidden.)

**Inside a host** (Core p. 247): the score keeps rising, but convergence does not dump them. Instead the host gets **3 marks** on them and launches IC. Leaving the host after that means convergence at once; jacking out is safer.

## Matrix actions (Core p. 237-243)

Format: **Name** (action type; marks needed; class) test [limit] v. defence: effect. Class A = Attack, S = Sleaze (both illegal), DP = Data Processing, FW = Firewall. Hot-sim, noise, grid and silent-running modifiers apply to the acting side only.

- **Brute Force** (Complex; 0; A) Cybercombat + Logic [Attack] v. Willpower + Firewall: places 1 mark. Declare 2 marks at -4 dice or 3 marks at -10 before rolling. Optionally 1 DV Matrix damage per 2 full net hits (resisted with DR + Firewall). Also hops to a grid you lack access to (defence 4 dice local, 6 global); a successful hop alerts no one.
- **Change Icon** (Simple; owner; DP) no test: give the icon a look you own or designed. Matrix Perception still sees what it is.
- **Check Overwatch Score** (Simple; 0; S) Electronic Warfare + Logic [Sleaze] v. 6 dice: see above.
- **Control Device** (same type as the deed; 1 mark for a Free deed, 2 for Simple, 3 for Complex; DP, or S when Sleaze limits) the deed's own skill + attribute [the deed's normal limit or your Data Processing, whichever is lower] v. the deed's own opposition. A deed with no test of its own (unlock a maglock, drop a clip) is Electronic Warfare + Intuition [Sleaze] v. Intuition + Firewall. Same order to several devices you own: no extra cost; otherwise split the pool. Weapons fired this way: see Rulings and `rigging.md`.
- **Crack File** (Complex; 1; A) Hacking + Logic [Attack] v. protection rating x 2: removes the protection.
- **Crash Program** (Complex; 1; A) Cybercombat + Logic [Attack] v. Intuition + Firewall: one named program (learned by Matrix Perception or seen working) stops and cannot restart until that device reboots.
- **Data Spike** (Complex; 0; A) Cybercombat + Logic [Attack] v. Intuition + Firewall: DV = your Attack + 1 per net hit + 2 per mark you hold on the target; Matrix damage, resisted with DR + Firewall.
- **Disarm Data Bomb** (Complex; 0; FW) Software + Intuition [Firewall] v. bomb rating x 2: any net hit deletes it; otherwise it goes off (damage, and the file is lost if so set).
- **Edit File** (Complex; 1; DP) Computer + Logic [Data Processing] v. Intuition + Firewall of the host holding it or the file's owner: create, change, copy, delete one detail (a short paragraph, one detail of a picture, 2-3 seconds of sound or video). A running change (a loop on a camera feed) needs the action every Combat Turn. A copy is yours. Fails on a protected file; a data bomb in it goes off on you. **Protect** your own file: a Simple Computer + Logic [Data Processing] test, the hits are the protection rating.
- **Enter/Exit Host** (Complex; 1 on the host; DP) no test: in or out; you leave onto the grid you came from.
- **Erase Mark** (Complex; 3 on the icon that bears the mark; A) Computer + Logic [Attack] v. Willpower + Firewall of the mark's placer (a host's IC: Host Rating + Firewall): removes one mark; 2 at -4 or 3 at -10, all on one icon and from one placer. Cannot remove an owner. You need no mark on the placer. On your own icon you are the owner, so you need nothing more.
- **Erase Matrix Signature** (Complex; 0; A) Computer + Resonance [Attack] v. signature rating x 2: wipes a Resonance signature. Needs a Resonance rating; a true Matrix action, so it risks Overwatch and failure damage.
- **Format Device** (Complex; 3; S) Computer + Logic [Sleaze] v. Willpower + Firewall: at its next reboot the device stays shut down for good: no wireless functions, unreachable from the Matrix, still usable by hand. Repair: Extended Software + Logic [Mental] (12, 1 hour).
- **Full Matrix Defense** (Interrupt; owner; FW) no test: -10 Initiative; for the rest of the Combat Turn add Willpower (again, if already in) to every defence against Matrix actions.
- **Grid Hop** (Complex; 0; DP) no test: move to a grid you have access to.
- **Hack on the Fly** (Complex; 0; S) Hacking + Logic [Sleaze] v. Intuition + Firewall: places 1 mark; 2 at -4, 3 at -10. Every 2 full net hits also count as 1 hit of Matrix Perception on the target. Also hops grids like Brute Force; a failed hop alerts no one.
- **Hide** (Complex; 0; S) Electronic Warfare + Intuition [Sleaze] v. Intuition + Data Processing: one icon that has spotted you loses you. Not against an icon holding a mark on you.
- **Invite Mark** (Simple; owner; DP) no test: offer marks on your icon (how many, how long they last, how long the offer stands); the guest places them as a Free Action. Once placed, only Erase Mark or a reboot removes them early.
- **Jack Out** (Simple; owner; FW) no test, or when link-locked Hardware + Willpower [Firewall] v. Logic + Attack of each icon locking you (one roll compared with each): you leave the Matrix and your device reboots; dumpshock if in VR. Only yourself.
- **Jam Signals** (Complex; owner; A) Electronic Warfare + Logic [Attack]: while your device takes no other Matrix action, every hit adds 1 noise to all Matrix actions by or against devices within 100 m (yours too).
- **Jump Into Rigged Device** (Complex; 3; DP) Electronic Warfare + Logic [Data Processing] v. Willpower + Firewall: needs a control rig and a rigger interface; no test for the owner or with the owner's leave; not while someone else is jumped in. Details: `rigging.md`.
- **Matrix Perception** (Complex; 0; DP) Computer + Intuition [Data Processing], against a silent icon v. Logic + Sleaze: each (net) hit answers one question (below). Beyond 100 m the first hit spots the target. Marks on an icon show as a count unless you have seen the placer's marks before or hold marks on the placer.
- **Matrix Search** (special; 0; DP) Computer + Intuition [Data Processing] against a threshold (below).
- **Reboot Device** (Complex; 3; DP) Computer + Logic [Data Processing] v. Willpower + Firewall; no test on your own device: it goes dark and comes back online when the Combat Turn after this one ends (or after a delay you set; anyone at the device can press its power button, and it is back when the Combat Turn after that ends). Only on devices and your own persona; not on hosts, living personas, sprites, IC, or a link-locked device. Rebooting your own persona: Overwatch Score to 0, your marks and everyone's marks on you gone, dumpshock if in VR; you come back on a grid you have access to (or the public grid).
- **Send Message** (Simple; none, or 1 for some targets; DP) no test: a short sentence, a picture or a file to a commcode; with DNI up to a paragraph; or open a live feed.
- **Set Data Bomb** (Complex; 1; S) Software + Logic [Sleaze] v. DR x 2: plant a bomb of rating up to your net hits on a file, with a passcode, set to delete the file or not. One per file. Opening, editing, copying, protecting, deleting or bombing the file without the code sets it off: (rating)D6 Matrix damage, resisted normally, to whoever tripped it; then it deletes itself (and the file, if so set). Matrix Perception finds it.
- **Snoop** (Complex; 1; S) Electronic Warfare + Intuition [Sleaze] v. Logic + Firewall: hear, read or record the target's traffic while your mark stays. A snooped call's other end can then be spotted (at once within 100 m if not silent).
- **Spoof Command** (Complex; 1 on the owner you imitate, none on the target; S) Hacking + Intuition [Sleaze] v. Logic + Firewall of the target: the device or agent obeys you as its owner. Not on IC, sprites, hosts or personas.
- **Switch Interface Mode** (Simple; owner; DP) no test: AR to VR or back. Not while link-locked.
- **Trace Icon** (Complex; 2; DP) Computer + Intuition [Data Processing] v. Willpower + Sleaze: you know the device's or persona's physical location while a mark stays. Not on hosts or IC.

**What one Matrix Perception hit can tell** (Core p. 235): spot an icon you seek; a file's last edit; boxes of Matrix damage; a data bomb on a file; programs a persona runs; the DR or one Matrix attribute; the target's commcode; the real type of a disguised icon; whether a file is protected and how strongly; the grid in use; whether something runs silent within 100 m or in this host; the last Matrix action an icon took and when; the marks on it (count, not placers).

**Matrix Search** (Core p. 241-242):

| Information | Threshold | Base time |
|---|---|---|
| general knowledge, public | 1 | 1 minute |
| limited interest, not publicised | 3 | 30 minutes |
| hidden, or actively hunted and erased | 6 | 12 hours |
| protected or secret | cannot be found by search | – |

Pool modifiers: intricate or specialised -1; obscure -2; on another grid -2. Hits above the threshold divide the base time (Browse halves it again). A failed search still takes the full base time. Secret data lives in hosts: inside the host, search with a base time of 1 minute for files its legitimate users open now and then; archived files are out of reach until someone with a mark brings them out.

## Matrix damage, biofeedback, dumpshock, link-lock (Core p. 228-229)

- **Matrix Condition Monitor**: 8 + DR / 2, rounded up. A persona's damage lands on the device running it. No wound modifier until it is full. Matrix damage is resisted with **DR + Firewall**.
- **Bricked** (full monitor): the device stops, often with smoke and sparks; parts without electronics still work (a blade stays sharp, a rotor drone autorotates down, a lock stays locked). In VR the user is dumped.
- **Repair**: toolkit, one hour, Hardware + Logic [Mental]. Each hit either removes one box or halves the time (30 min, 15 min ... down to one Combat Turn). The device is offline meanwhile. A glitch leaves a quirk you reveal later; a critical glitch bricks it for good.
- **IC and sprites** have Matrix monitors too and cannot be repaired; their damage is gone once they are shut down or go back to the Resonance. **Hosts and files** cannot take Matrix damage. **Technomancers** take Matrix damage as Stun, resisted with their living persona's DR + Firewall.
- **Biofeedback**: only in VR. Stun in cold-sim, Physical in hot-sim, unless the attack says otherwise. Resist with **Willpower + Firewall**. It does carry wound modifiers.
- **Dumpshock** (leaving VR without switching to AR first): **6S** cold-sim, **6P** hot-sim, biofeedback, so Willpower + Firewall; then **-2 dice on everything for (10 - Willpower) minutes**. Dumped because the device was bricked: no Firewall left, Willpower alone.
- **Link-lock**: the user cannot Switch Interface Mode, Enter/Exit Host or Reboot the device running their persona. Only a successful **Jack Out** frees them (with dumpshock). Any persona can be link-locked, agents, sprites and technomancers included.

## Programs (Core p. 243-246)

A program helps only while it runs; no two copies of one program at once. Common programs 80¥; hacking programs 250¥, Avail 4R (see Rulings). Each line is the full effect.

**Common**:
- **Browse**: Matrix Search takes half the time.
- **Configurator**: stores one full deck configuration; at a reconfigure you may switch to it entirely (Configurator may stop running then; it keeps the stored setup).
- **Edit**: +2 to the Data Processing limit of Edit File.
- **Encryption**: +1 Firewall.
- **Signal Scrub**: noise reduction 2.
- **Toolbox**: +1 Data Processing.
- **Virtual Machine**: 2 more program slots, but every time the persona takes Matrix damage it takes 1 extra box, unresisted.

**Hacking**:
- **Armor**: +2 dice to resist Matrix damage.
- **Baby Monitor**: you always know your Overwatch Score.
- **Biofeedback**: your Matrix damage to a living target in VR is matched by equal biofeedback (Stun in cold-sim, Physical in hot-sim), also when their failed Attack bounces off you; resisted with Willpower + Firewall.
- **Biofeedback Filter**: +2 dice to resist biofeedback.
- **Blackout**: as Biofeedback, but always Stun.
- **Decryption**: +1 Attack.
- **Defuse**: +4 dice to resist data bomb damage.
- **Demolition**: +1 to the rating of data bombs you set.
- **Exploit**: +2 Sleaze for Hack on the Fly.
- **Fork**: one action against two targets, one test with both targets' modifiers; each defends and is resolved apart.
- **Guard**: the extra DV from marks on you drops by 1 per mark.
- **Hammer**: +2 DV on Matrix damage you cause (not on damage an attacker takes from failing against you).
- **Lockdown**: a persona you damage is link-locked until you stop running it or they Jack Out.
- **Mugger**: the bonus DV from your marks rises by 1 per mark.
- **Shell**: +1 die to resist Matrix and biofeedback damage; stacks with other programs.
- **Sneak**: +2 dice against Trace Icon; convergence does not reveal your location.
- **Stealth**: +1 Sleaze.
- **Track**: +2 Data Processing for Trace Icon, or instead cancels the target's Sneak bonus.
- **Wrapper**: Change Icon may give any look at all; Matrix Perception still shows the truth to someone who checks.

**Agents** (Core p. 246): rating 1-6; rating 1-3 cost rating x 1,000¥, 4-6 rating x 2,000¥, Avail rating x 3. An agent fills a program slot, has its rating as its attributes and as Computer, Hacking and Cybercombat, uses the device's Matrix attributes and running programs, is about as clever as a pilot of the same rating, and appears as its own persona. Damage to it goes to the device it runs on (it shares the device's monitor).

## Hosts (Core p. 246-247)

- **Host Rating** 1-12. Its four attributes are the rating, +1, +2 and +3, in any order (a rating 4 host might be A 5, S 4, DP 7, FW 6). The host and all its IC share them. The Host Rating stands in for any Mental attribute.

| Rating | Typical host |
|---|---|
| 1-2 | personal sites, pirate archives, public education |
| 3-4 | small businesses, low-end shops, public libraries, small policlubs |
| 5-6 | social media, small colleges, local police, international policlubs |
| 7-8 | Matrix games, big universities, a corp's local host, minor government offices |
| 9-10 | wealthy groups, a corp's regional host, major government, high-security sites |
| 11-12 | megacorporate headquarters, military command, clandestine head offices |

- **Spotting**: a host is seen from anywhere, at no distance. Inside, you see only what is inside (messages and calls still pass). Hosts sit on a grid but can be entered from any grid; inside, your grid no longer matters (the public grid's -2 still does). GOD watches traffic in and out, not what you do inside.
- **Entering**: 1 mark, Enter/Exit Host. Some IC can trap you inside.
- **Archives**: files nobody is using are locked deep in the host, out of a hacker's reach. Someone with a mark on the file must bring it out first.
- **Shared knowledge**: the host and all its IC share marks and spotting. A mark placed by one is held by all; what one spots, all spot.
- **Security response**: when it catches something unauthorised or illegal, the host tells its owner (or the spider on duty) and starts IC: **one new IC program as each Combat Turn begins**, at most its rating in IC running at once, never two of one type. Bricked IC vanishes; the host may start a new copy next turn. Most hosts keep only Patrol IC running all the time.

## IC (Core p. 247-249)

Each IC is a persona with its own Matrix monitor and Initiative. It attacks with **Host Rating x 2 [Attack]** (a Complex Action) against the defence named below. A failed IC attack hurts the IC like any failed Attack action. IC is legal: it never adds to anyone's Overwatch Score. Damage below uses the host's Attack as base DV, +1 per net hit, +2 per mark the host holds on the target.

- **Acid** (v. Willpower + Firewall): with 1+ net hits, Firewall -1 until the device reboots; at Firewall 0, 1 DV Matrix damage per net hit instead.
- **Binder** (v. Willpower + Data Processing): the same against Data Processing.
- **Black IC** (v. Intuition + Firewall): link-locks; Matrix damage as above, and the same amount again as biofeedback.
- **Blaster** (v. Logic + Firewall): Matrix damage as above with biofeedback, which is always Stun; a hit link-locks.
- **Crash** (v. Intuition + Firewall): if the host holds a mark on you, a hit crashes one of your programs at random; it cannot run again until a reboot.
- **Jammer** (v. Willpower + Attack): the same as Acid against Attack.
- **Killer** (v. Intuition + Firewall): Matrix damage as above.
- **Marker** (v. Willpower + Sleaze): the same as Acid against Sleaze.
- **Patrol** (no attack): runs Matrix Perception on every icon in the host, checking marks and looking for illegal acts; reports to the host. Having a mark is not illegal, only placing it. It never takes failure damage.
- **Probe** (v. Intuition + Firewall): each success gives the host (and so all its IC) one more mark on you, up to 3.
- **Scramble** (v. Willpower + Firewall): if the host has 3 marks on you, a hit forces your device to reboot at once, with dumpshock if in VR.
- **Sparky** (v. Intuition + Firewall): Matrix damage as above, with biofeedback.
- **Tar Baby** (v. Logic + Firewall): a hit link-locks you; if already locked, the host gets a mark on you instead (up to 3).
- **Track** (v. Willpower + Sleaze): a hit while the host holds 2+ marks on you gives the host and its owner your physical location, usually passed to real-world security at once.

**IC numbers** (Ruling, the book gives none in full): Initiative Host Rating + Data Processing + 4D6 (it counts as hot-sim, Core p. 247; the Host Rating stands in for Intuition). Matrix monitor 8 + Host Rating / 2, rounded up. It defends against attacks with the Host Rating for the Mental attribute plus the host's matching Matrix attribute.

**Spiders** are security hackers or riggers working for the host's owner; build them as NPC hackers (`opposition.md`). A spider in the host gets the host's alerts.

## Technomancers (Core p. 249-259)

Rare, feared and often hunted; most hide what they are.

### Resonance and signatures (Core p. 249-250)

- **Resonance** attribute: its natural maximum is Essence rounded down (6 + Submersion grade before Essence loss). For every point or part of a point of Essence lost, both current Resonance and its maximum drop by 1. At Resonance 0 the technomancer loses all Resonance abilities.
- **Signatures**: each Resonance ability leaves a signature on the target (and in the host, if used inside one), rating = the user's Resonance, lasting rating x 1 hour. A technomancer or sprite always carries their own. Another Resonance being notices one with 3+ hits on Matrix Perception (as well as the usual answers), recognises it if seen before (maybe a Memory test), and with 5+ hits also learns what sort of being or ability made it. Erase Matrix Signature removes one, or hides a being's own signature for 1 Combat Turn per hit.

### Resonance actions (Core p. 250)

Resonance actions work only in the Matrix but are **not Matrix actions**: no hot-sim bonus, no Overwatch Score, no marks needed. Most cause Fading. A technomancer may also take normal Matrix actions, with all their rules.

- **Call/Dismiss Sprite** (Simple): a registered sprite shows up as the next Combat Turn begins; or send one back, freeing it from its remaining tasks.
- **Command Sprite** (Simple): give a task.
- **Compile Sprite** (Complex): Compiling + Resonance [Level] v. the sprite's Level.
- **Decompile Sprite** (Complex): Decompiling + Resonance [Level] v. the sprite's Level (+ its compiler's Resonance if registered).
- **Kill Complex Form** (Complex): Software + Resonance [Level] v. the form's Level + the threader's Resonance.
- **Register Sprite** (Complex, but takes hours): Registering + Resonance [Level] v. the sprite's Level x 2.
- **Thread Complex Form** (Complex): Software + Resonance [Level] v. what the form names.

### Living persona (Core p. 250-251)

| Matrix attribute | Equals |
|---|---|
| Device Rating | Resonance |
| Attack | Charisma |
| Sleaze | Intuition |
| Data Processing | Logic |
| Firewall | Willpower |

- No reconfiguring, no programs (the Resonance [Program] echo excepted), no storage (keep files on nearby devices). Not a device: never a master, slave or part of a PAN or WAN.
- Modes: AR or hot-sim VR only (cold-sim only through a deck or commlink). Initiative as usual for the mode, from the living persona's numbers (hot-sim: Logic + Intuition + 4D6). Add Resonance to Addiction tests for hot-sim.
- **+2 dice on all Matrix Perception tests.**
- No Matrix monitor: Matrix damage comes off the **Stun** monitor (resisted with Resonance + Willpower, i.e. DR + Firewall).
- **Rebooting** works as Reboot Device on yourself, but is not a Matrix action. A common habit before sleep.
- Using a commlink or deck instead hides the talent but switches off all Resonance abilities: one persona at a time.

### Threading and Fading (Core p. 251-252)

1. Pick a known complex form and a **Level**, up to **Resonance x 3** (Core p. 251). A higher Level is stronger and fades harder.
2. Roll Software + Resonance [Level] against what the form names. Noise, another grid and the public grid apply. Only on icons you have spotted.
3. **Fading**: the form's FV (from L), **minimum 2**. Resist with **Resonance + Willpower**. Physical if your hits on the threading test exceeded your Resonance (see Rulings), otherwise Stun. Fading heals only by rest (natural healing, `hazards.md`).

- **Duration**: I immediate; S sustained (each sustained form costs -2 dice on all your actions; something distracting calls for Resonance + Willpower (2) to keep them; none while unconscious); P permanent (sustain it for Level Combat Turns and the effect stays).
- **Killing** someone's sustained form: each net hit of Kill Complex Form takes 1 off the hits of its threading test; at 0 it ends. You resist Fading as if you had threaded that form.
- **Learning**: analyse a form with Software + Intuition [Mental]: 12 / hits = days of study; then pay **4 Karma** (Core p. 107). You may know at most **Resonance x 2** forms (at creation, Logic; `creation.md`).
- A form that targets a Device also works on a persona.

### Complex forms (Core p. 252-253)

Target · Duration · FV (L = Level):

- **Cleaner** (Persona · P · L+1): Simple Software + Resonance [Level]; each hit takes 1 off the target's Overwatch Score.
- **Diffusion of [Attribute]** (Device · S · L+1; four forms, one per Matrix attribute): v. Willpower + Firewall; the attribute drops by your net hits, to no less than 1.
- **Editor** (File · P · L+2): v. Intuition + Data Processing of the file's owner; make as many changes as that many net hits of Edit File would.
- **Infusion of [Attribute]** (Device · S · L+1; four forms): Level must be at least the attribute's value; the attribute rises by your hits, at most to double; one Infusion per attribute; ends if that attribute is swapped in a reconfigure.
- **Static Veil** (Persona · S · L-1): Simple test, threshold 1 on the public grid, 2 elsewhere; while sustained and the target stays on its grid, its Overwatch Score does not grow with time (illegal actions still raise it).
- **Pulse Storm** (Persona · I · L+0): v. Logic + Data Processing; each net hit adds 1 noise to the target.
- **Puppeteer** (Device · I · L+4): v. Willpower + Firewall, threshold 1 (Free), 2 (Simple), 3 (Complex action); on success the target takes that Matrix action as its next action.
- **Resonance Channel** (Device · S · L-1): Simple test; each hit removes 1 point of distance noise to that device.
- **Resonance Spike** (Device · I · L+0): v. Willpower + Firewall; each net hit is 1 box of Matrix damage, with no resistance roll.
- **Resonance Veil** (Device · S · L-1): v. Intuition + Data Processing; the target believes a false Matrix event; to see through it, it needs a Matrix Perception test with a threshold of your net hits.
- **Static Bomb** (Self · I · L+2): v. Intuition + Data Processing of every icon that has spotted you (each compared apart); each one you beat loses you, except those holding a mark on you.
- **Stitches** (Sprite · P · L-2): Simple test; each hit heals 1 box of the sprite's Matrix damage.
- **Transcendent Grid** (Self · I · L-3): Simple test; for 1 minute per hit you are on every grid at once: no cross-grid or public-grid penalty for you, and none for those targeting you.
- **Tattletale** (Persona · P · L-2): Simple test; each hit adds 1 to the target's Overwatch Score (only if it has one).

### Sprites (Core p. 254-259)

- A sprite is a persona with no device. Its **DR and Resonance equal its Level**; Matrix monitor 8 + Level / 2 (rounded up, as for devices); **4D6** Initiative dice; its skills (listed below) at its **Level** (Ruling, following the book's example, Core p. 254). Its owner is its technomancer; it carries their signature, and tracing it finds them.
- A sprite gets its **own Overwatch Score** from the moment it is compiled; when a demiGOD or host converges on it, it simply vanishes, tasks and all, and the tracer gets its technomancer's location.
- **Compiling**: choose Level up to **Resonance x 2**; each net hit = **one task**. Only one compiled (unregistered) sprite at a time. **Fading: 2 DV per hit the sprite rolled** (not net hits), minimum 2, win or lose; Physical if the Level exceeds your Resonance, else Stun.
- **A task** is one simple job: one use of a power; one Combat Turn of Matrix actions for one purpose; or fighting until the foes are beaten or you are safe. Sustaining a power it already uses for you costs no new task unless you change it. A **remote task** (somewhere you are not: a host you are outside, or another grid) ends the sprite: it goes back to the Resonance when done, remaining tasks lost.
- **Registering**: takes Level hours, during which neither of you acts and its Overwatch Score does not grow with time. Then Registering + Resonance [Level] v. Level x 2; Fading 2 DV per sprite hit, minimum 2. With a net hit, it is **registered**: its Overwatch Score is erased (it restarts if the sprite acts illegally), your net hits are added to its tasks, and it no longer counts as your compiled sprite. Registered sprites at most = your **Logic**. A registered sprite stays while it owes at least one task.
- **Registered sprite tasks** (one task each): anything a compiled sprite does; **Aid Study** (+Level dice to learn one complex form); **Assist Threading** (+Level dice on one threading test); **Loaned Task** (it obeys another persona for the tasks you lend, in ways you do not control); **Remote Task** (it comes back afterwards); **Re-register** (roll again: success adds net hits minus the one spent; failure leaves it with no tasks); **Standby** (it waits in the Resonance until called); **Sustain Complex Form** (it carries the sustaining penalty for up to Level Combat Turns per task).
- **Link**: while you are online you and your sprites talk mind to mind. Offline, they finish their work, then compiled ones vanish and registered ones wait.
- **Decompiling**: each net hit removes one owed task; at 0 the sprite leaves for the Resonance when it next acts. Fading 2 DV per sprite hit, minimum 2.
- Sprites are personas but not devices: no PAN or WAN.

**Sprite powers** (using one is a Resonance action, not a Matrix action):
- **Camouflage**: hides a file inside another file; it shows only to a Matrix Perception test that looks for it specifically (the sprite too).
- **Cookie**: Hacking + Resonance [Sleaze] v. Intuition + Firewall; the target carries a silent cookie file (protected at the sprite's Level) logging hosts entered, contacts (who and when, not what), programs used. Net hits set the detail (1 an outline, 4+ a full report). At the set time it sends itself to the sprite (deleted if the sprite is not in the Matrix). Found with Matrix Perception on the carrier; removed by cracking it and deleting it.
- **Diagnostics**: Simple Hardware + Level [Data Processing]; with any hit, the person using or repairing the device gets +1 limit and +1 die per hit, as teamwork, while the sprite keeps at it.
- **Electron Storm**: Cybercombat + Resonance [Attack] v. Intuition + Firewall; on the hit and on each later action while it sustains this, Resonance DV Matrix damage, resisted normally, and 2 noise on the target. Any Matrix damage to the sprite ends its storms.
- **Gremlins**: Hardware + Level [Attack] v. DR + Firewall; success makes the device glitch (you pick a fitting fault); 4+ net hits is a critical glitch (it crashes, burns out, shocks its user).
- **Hash**: protects a file so only the sprite can unprotect it, for up to Level x 10 Combat Turns; it reverts if the sprite lets go, and is ruined if the sprite is destroyed while holding it.
- **Stability**: on a persona or device the sprite has a mark on: ignore ordinary glitches (Gremlins included), critical glitches become ordinary.
- **Suppression**: in a host, IC launched while this runs is delayed Level / 2 Combat Turns and can neither act nor be targeted meanwhile.
- **Watermark**: an invisible tag, seen only by Resonance beings, to leave hidden messages; overwritten by another watermark or wiped with Erase Matrix Signature; otherwise lasts as long as the icon.

**Sprite types** (Core p. 258-259), L = Level; all have 4D6 Initiative dice and Resonance L:

| Sprite | A | S | DP | FW | Initiative | Skills | Powers |
|---|---|---|---|---|---|---|---|
| Courier | L | L+3 | L+1 | L+2 | L x 2 + 1 | Computer, Hacking | Cookie, Hash |
| Crack | L | L+3 | L+2 | L+1 | L x 2 + 2 | Computer, Electronic Warfare, Hacking | Suppression |
| Data | L-1 | L | L+4 | L+1 | L x 2 + 4 | Computer, Electronic Warfare | Camouflage, Watermark |
| Fault | L+3 | L | L+1 | L+2 | L x 2 + 1 | Computer, Cybercombat, Hacking | Electron Storm |
| Machine | L+1 | L | L+3 | L+2 | L x 2 + 3 | Computer, Electronic Warfare, Hardware | Diagnostics, Gremlins, Stability |

### Submersion (Core p. 257-258)

- Grades from 1 up; a grade never exceeds Resonance (if Resonance falls below it, the grade falls too, no refund). Cost: **10 + (Grade x 3) Karma** (see Rulings).
- Resonance maximum becomes 6 + grade (Karma still buys each point). The first grade opens the Resonance Realms (no rules in the core).
- Each grade gives one **echo**; none twice unless it says so (repeats stack):
  - **Attack / Sleaze / Data Processing / Firewall Upgrade**: +1 to that living persona attribute (each up to twice).
  - **Mind over Machine**: counts as a control rig 1 (`rigging.md`); up to three times, +1 each.
  - **NeuroFilter**: +1 die against biofeedback (up to twice).
  - **Overclocking**: +1D6 Initiative in hot-sim VR.
  - **Resonance Link**: one-way empathic link to one other technomancer (mood, attack, pain, danger); two-way if both take it.
  - **Resonance [Program]**: the effect of one named common or hacking program; may be taken again for other programs.

## At the Table

- **Rolls**: the Test roll takes attribute + skill; set the limit with the stepper to the deck's (or host's, or form's Level) number. Firewall, Sleaze, DR and other device numbers are not on the sheet: for a defence like Intuition + Firewall, pick the attribute and step the dice up by the device number. Hot-sim (+2), running silent (-2), noise, grid penalties and program dice also go on the modifier. Wounds count on Matrix actions and defences, not on damage, biofeedback or Fading resistance.
- **Initiative**: a decker in VR uses the 3d6 or 4d6 button; you set the score from Data Processing + Intuition, minus wounds. IC and sprites are yours to roll: `{count:4, sides:6, modifier:<base>}`.
- **Full Matrix Defense** is a score change: `score_changes: [{who, by:-10}]`; it needs 10 left on the score. Put "Full Defense" on as a condition if it helps you remember; "Hot-sim VR" is offered as a condition too.
- **IC** goes on the board as a `grunt` with a Condition monitor of its Matrix boxes; a spider as `named`. A technomancer's **sprite** goes on as a `drone` (the one-monitor kind) on side `owned` with its technomancer, the monitor being its Matrix boxes; note its damage before `end_fight`.
- **Two-attribute pools the tray lacks** (Resonance + Willpower for Fading and a living persona's soak; Willpower + Firewall; Logic + Sleaze): pick one attribute row and step the other number onto the dice, as table.md does for Body + Armor; no limit; wounds waived on resistance tests. A technomancer's Resonance is written on the Attributes line like Magic.
- **Runner's damage**: a decker's or rigger's device damage is the sheet's `Matrix: 0/n` line (n = 8 + DR / 2). Biofeedback and dumpshock go on Stun or Physical. A technomancer has no Matrix line: Matrix damage goes on Stun.
- **Overwatch**: `counters: [{counter:'overwatch', by:<defender's hits>}]` after each Attack or Sleaze action; 2D6 `secret: true` every 15 minutes.

## Rulings

Where the core disagrees with itself or is silent:

- **Hot-sim bonus**: +2 dice on Matrix actions for a decker or technomancer (Core p. 230); a rigger jumped in on hot-sim gets +1 die on Matrix, Vehicle, Gunnery and Sensor tests instead, as the rigging page prints it (Core p. 266). Do not stack them.
- **Action types**: Check Overwatch Score is Simple (its entry, Core p. 238), not Complex (the list on Core p. 164). Data Spike and Crash Program are Complex (their entries), not Simple (the index on Core p. 244).
- **Erase Matrix Signature** is an Attack action (its entry, Core p. 239), though the index also lists it under Firewall.
- **Kill Complex Form** uses [Level] (Core p. 250), not [Mental] (p. 251). **Decompile Sprite** uses [Level] (p. 250), not [Social] (p. 256): both follow the action list.
- **Threading Fading**: it turns Physical when your hits on the threading test exceed your Resonance (Core p. 251-252); count the hits after the [Level] limit, since only those count for anything else.
- **Living persona damage resistance**: the book says DR + Firewall (Core p. 229), which for a living persona is Resonance + Willpower.
- **Drone and vehicle weapons by Control Device**: Control Device's text says Gunnery + Agility (Core p. 238); the Gunnery rule says Gunnery + Logic for remote-operated weapons (Core p. 183). Play Logic for remote and jumped-in fire, Agility for a mount worked by hand.
- **Hacking program Availability**: 4R (Core p. 246); the gear table prints 6R (Core p. 442). Play 4R, the Matrix chapter's own number.
- **"Trace User"** in the Sneak and Track programs means the Trace Icon action.
- **Submersion cost**: Core p. 257 prints "10 x (Grade x 3)"; play it as initiation's 10 + (Grade x 3) (Core p. 107), which fits the rest of the advancement table.
- **IC Initiative and monitor**, **sprite skill ratings**: see their sections; the book implies but does not state them.
- **Erase Mark on yourself**: your own icon is yours, so you hold more than the 3 marks it asks for.

## What you track secretly

1. The Overwatch Score (counter) and any NPC hacker's score, and when each started (2D6 every 15 minutes).
2. Opposition numbers: DR and attributes of devices, Host Rating and attribute order, IC loaded and running, which spider is on duty.
3. Which icons run silent and where.
4. Marks NPC icons and hosts hold on the runners. A hacker may see marks on their own icon only with Matrix Perception, and then only a count.
5. Alerts already sent to owners, and the clocks: one IC per Combat Turn, the response team after convergence.
6. NPC Matrix and physical monitors (IC, spider decks, enemy drones), and sprites' Overwatch Scores.
7. File protection ratings and data bombs, until analysed; search thresholds.
8. Resonance signatures left behind, and how long they last.
