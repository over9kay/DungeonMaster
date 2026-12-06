# Shadowrun 5e: The Matrix, technomancers and rigging

Source: *Shadowrun Fifth Edition Core Rulebook* (CAT27000, 2nd print), chapters "The Matrix" (printed pp. 214–259) and "Riggers" (pp. 260–273), plus the Sensor rules from Combat (p. 184) and the errata (CAT27000E). Page refs are printed page numbers (PDF page = printed + 2). Test notation as in the book: **Skill + Attribute [Limit] v. Defence pool**, with (threshold, interval) for extended tests.

---

## 1. Matrix basics

### Matrix attributes (ASDF) (p. 226)
- Four attributes: **Attack, Sleaze, Data Processing, Firewall**. Most devices (commlinks included) have only Data Processing and Firewall. Decks and hosts have all four.
- Every Matrix action belongs to one attribute, which is **the limit** for that action's test.
  - Attack and Sleaze actions are **illegal**.
  - Data Processing actions are generally legal.
  - Firewall is defensive and acts as virtual armour.
- **Files** have no ratings. They defend with their **owner's** ratings. Protection on a file does have a rating.

### Device ratings (p. 234)
| Device Rating | Type | Examples |
|---|---|---|
| 1 | Simple | General appliances, public terminals, entertainment systems |
| 2 | Average | Standard personal electronics, basic cyberware, vehicles, drones, weapons, residential security devices |
| 3 | Smart | Security vehicles, alphaware, corporate security devices |
| 4 | Advanced | High-end devices, betaware, military vehicles and security devices |
| 5 | Cutting Edge | Deltaware, credsticks, black-ops vehicles and security devices |
| 6 | Bleeding Edge | Billion-nuyen experimental devices, space craft |

For most devices, Data Processing and Firewall = Device Rating. When a defence test calls for a Mental attribute, use the **owner's** rating. A completely unattended device uses its **Device Rating** in place of missing Mental attributes (p. 237).

GM security examples (p. 356):

| Device | Rating |
|---|---|
| Vending machine | 1 |
| Camera | 1 |
| Door lock | 2 |
| Sensor | 2 |
| Common drone | 3 |
| Security drone | 3 |
| Workstation | 3 |
| Corporate server | 4 |
| Security controller | 5 |

### Cyberdecks (p. 227)
The deck table lists an **Attribute Array** of four numbers. The user assigns them to ASDF when the deck boots.

| Deck | Device Rating | Array | Programs | Avail | Cost |
|---|---|---|---|---|---|
| Erika MCD-1 | 1 | 4 3 2 1 | 1 | 3R | 49,500¥ |
| Microdeck Summit | 1 | 4 3 3 1 | 1 | 3R | 58,000¥ |
| Microtrónica Azteca 200 | 2 | 5 4 3 2 | 2 | 6R | 110,250¥ |
| Hermes Chariot | 2 | 5 4 4 2 | 2 | 6R | 123,000¥ |
| Novatech Navigator | 3 | 6 5 4 3 | 3 | 6R (Gear chapter p. 439: 9R) | 205,750¥ |
| Renraku Tsurugi | 3 | 6 5 5 3 | 3 | 9R | 214,125¥ |
| Sony CIY-720 | 4 | 7 6 5 4 | 4 | 12R | 345,000¥ |
| Shiawase Cyber-5 | 5 | 8 7 6 5 | 5 | 15R | 549,375¥ |
| Fairlight Excalibur | 6 | 9 8 7 6 | 6 | 18R | 823,250¥ |

**Reconfiguring** (p. 228) is a **Free Action**, taken only on your own Action Phase. It is not a Matrix action. Each reconfiguration does one of these:
- swaps two Matrix attributes,
- swaps a running program for a stored one,
- loads a program into an empty slot, or
- unloads one.

Decks include a sim module (VR needs only a DNI), a universal data connector and about 1 m of retractable cable.

### Matrix damage (p. 228)
- **Matrix Condition Monitor:** 8 + (Device Rating ÷ 2) boxes.
- Matrix damage is always resisted with **Device Rating + Firewall**.
- When a persona is hit, the device running it takes the damage. Technomancers take it as **Stun** instead, still resisted with their living persona's Device Rating + Firewall.
- Matrix damage carries no penalty until the monitor is full. Technomancer Stun and biofeedback damage do carry wound modifiers.
- **Bricking:** a full monitor means the device stops working, often with sparks and smoke. A user in VR is dumped and suffers dumpshock. Mechanical function can remain (a vibrosword stays sharp, a lock stays locked).
- **Repair** (p. 228): toolkit, 1 hour, **Hardware + Logic [Mental]**.
  - Each hit either removes 1 box or halves the time (½ hour, then 15 minutes, and so on, down to a minimum of 1 Combat Turn).
  - The device is offline while it is repaired.
  - **Critical glitch:** the device is permanently bricked.
  - **Glitch:** the device becomes "a bit glitchy" (GM's choice).
- IC and sprites have Matrix Condition Monitors and can't be repaired. They lose all damage when they stop running or return to the Resonance. Hosts and files can't take Matrix damage.

### Biofeedback, dumpshock and link-lock (p. 229)
- **Biofeedback** is dangerous only in VR. It is **Stun in cold-sim** and **Physical in hot-sim** (unless the attack says otherwise). Resist with **Willpower + Firewall**.
- **Dumpshock:** being disconnected from VR without switching to AR first.
  - Damage is **6S** (cold-sim) or **6P** (hot-sim), resisted with Willpower + Firewall. If the deck was bricked, Willpower only.
  - Afterwards, **−2 dice pool on all actions for (10 − Willpower) minutes**.
- **Link-locked:** you cannot use Switch Interface Mode, Enter/Exit Host or Reboot on your persona's device. Escape with **Jack Out**, which usually means dumpshock. Any persona can be link-locked.
  - Falling unconscious in VR normally switches you to AR. If you are link-locked, you stay in VR, and IC keeps attacking.

### User modes (pp. 229–230)
| Mode | Initiative | Initiative Dice | Notes |
|---|---|---|---|
| Augmented Reality | Physical Initiative | Physical Initiative Dice | Can be distracting: GM may apply −2 to physical Perception if focused on AR. No biofeedback. |
| Cold-sim VR | Data Processing + Intuition | **3D6** | Biofeedback is Stun. |
| Hot-sim VR | Data Processing + Intuition | **4D6** | **+2 dice pool bonus to Matrix actions**. Biofeedback is Physical. Addictive (p. 413). |

The maximum is 5D6 Initiative Dice. In VR your body goes limp.

### Noise (p. 230)
Noise level = distance noise + situational noise − noise reduction. Any **positive** remainder is a **negative dice pool modifier** to your Matrix actions. **Noise never applies to defence or resistance tests.**

| Physical distance to target | Noise |
|---|---|
| Directly connected (any distance) | 0 |
| Up to 100 m | 0 |
| 101–1,000 m | 1 |
| 1,001–10,000 m | 3 |
| 10,001–100,000 m | 5 |
| Greater than 100 km | 8 |

| Situation | Noise |
|---|---|
| Dense foliage | 1 per 5 m |
| Faraday cage | no signal, action blocked |
| Fresh water | 1 per 10 cm |
| Jamming | 1 per hit on Jam Signals |
| Metal-laced earth or wall | 1 per 5 m |
| Salt water | 1 per cm |
| Spam zone or static zone | Rating |
| Wireless negation (wallpaper, paint) | Rating |

| Noise rating | Spam zone | Static zone |
|---|---|---|
| 1 | City downtown | Abandoned building |
| 2 | Sprawl downtown | Abandoned neighborhood, barrens |
| 3 | Major event or advertising blitz | Rural area, abandoned underground area, heavy rain or snow |
| 4 | Commercial area in a city | Wilderness, severe storm |
| 5 | Commercial area in a sprawl | Remote place with satellite access only |
| 6 | Massive gathering or widespread emergency | Remote, enclosed place (cave, desert ruin) |

(Verified against the page layout.)

### Illegal actions (p. 231)
**All Attack and Sleaze actions are illegal.**
- **Failed Attack action:** you take **1 box of Matrix damage per net hit** the defender scored. This damage **can't be resisted**.
- **Failed Sleaze action:** the target places **a mark on you**. A device then informs its owner, and a host launches IC. If it already has 3 marks on you, it gets no more marks but still informs and launches IC.
- **Noticing** (p. 236):
  - A **successful Attack** tells the target it is under attack, but it doesn't spot you automatically. It usually searches on its next action, alerts its owner, and (if a host) launches IC.
  - A **failed Attack** goes unnoticed, apart from the rejected-code damage.
  - A **successful Sleaze** action doesn't increase your visibility.

### Overwatch Score (OS) and convergence (pp. 231–232)
- Your OS starts at your first illegal action after a fresh boot.
- Each Attack or Sleaze action adds **the number of hits the target rolled on its defence test**.
- Every **15 minutes** after the OS starts, it increases by **2D6**, rolled secretly by the GM.
- **At OS 40: convergence.**
  - The demiGOD hits you for **12 DV Matrix damage**, resisted normally.
  - It forces your persona to **reboot**: all marks are erased, and you are dumped (dumpshock if in VR).
  - It reports your **physical location** to the grid owner and to the host you were in.
- The GM keeps the OS secret. Check it with the **Check Overwatch Score** action or the **Baby Monitor** program.
- Sanctioned users (G-men, security spiders, IC) never gain an OS.
- **Host convergence** (p. 247): your OS keeps accumulating inside a host. If it converges while you're in a host, the host gets **3 marks** on you and starts deploying IC. If you leave the host after that, the grid's demiGOD converges on you immediately.
- A **reboot** resets your OS to 0 and erases all marks.

### Direct connections, PANs, WANs (pp. 232–233)
- A **direct connection** (cable to the universal data connector) ignores all noise and all grid/public-grid modifiers. Cable costs about 5¥ per metre.
- **Throwbacks** (non-wireless devices) can only be hacked by direct connection.
- A **PAN**: a commlink or deck can have up to **(Device Rating × 3)** slaved devices.
  - A slave defends with the **higher** of its own or its master's rating, for each rating in the test. This doesn't apply against a direct-connection attack.
  - A **mark on a slave also marks the master**, even if the mark was made through a direct connection.
  - A failed Sleaze action against a slave gives the mark only to the device's owner.
- A **WAN** has devices slaved to a host, with no practical limit. Inside the host you are **directly connected** to every WAN device. Only devices can be slaves; a WAN's master must be a host.

### Grids (pp. 233–234)
- **Public grid:** all Matrix actions at **−2**, even inside a host.
- **Local grids:** accessible only from their service area.
- **Global grids:** the ten Big Ten corps. They share security and OS data.
- **Acting on a target on another grid:** **−2**. This doesn't apply inside a host.
- **Hopping grids:** Grid Hop if you have access. Otherwise Brute Force or Hack on the Fly against **4 dice (local grid)** or **6 dice (global grid)**.

### Personas, spotting, running silent (pp. 235–236)
- You can only run one persona at a time. Switching requires rebooting both devices.
- An agent running alongside you has its own persona. Each IC program has a persona. A technomancer has a living persona.
- **Spotting:**
  - Icons not running silent within **100 m** of your physical location are spotted automatically.
  - Further away, use Matrix Perception (a Simple Test).
  - Hosts are always spottable (no physical distance).
  - Icons you have marked are always spotted.
  - Once spotted, an icon stays spotted until it uses **Hide** successfully, reboots or jacks out.
- **Running silent:**
  - Switching it on is a **Simple Action**.
  - **−2 to all your Matrix actions** while silent.
  - To find a silent icon, first learn it exists (one hit on Matrix Perception, asking about silent icons within 100 m or in the host). Then make an **Opposed Computer + Intuition [Data Processing] v. Logic + Sleaze** test. Ties go to the hider.
  - With several silent icons present, you pick randomly which one you test against.
  - Marks can't run silent.

| Matrix Spotting Table | Not running silent | Running silent |
|---|---|---|
| Within 100 m | Automatic | Opposed Computer + Intuition [Data Processing] v. Logic + Sleaze |
| Outside 100 m | Simple Computer + Intuition [Data Processing] | (same opposed test) |
| A host | Automatic | (same opposed test) |

### Marks and owners (pp. 236–237)
- **MARK** = "Matrix authentication recognition key". **Only personas may mark icons.**
- There are three ways to get a mark: be invited (Invite Mark), **Brute Force** (loud) or **Hack on the Fly** (sneaky).
- **Maximum 3 marks per icon.**
- Marks last **one Matrix session** and are deleted on reboot. They can't be given or transferred.
- **Ownership:**
  - Every device, persona, host and file has exactly one owner.
  - **Owning = 4 marks.**
  - An owner can always spot their icon.
  - Transferring ownership takes about 1 minute.
  - Illegal transfer: Hardware toolkit and an **Extended Hardware + Logic [Mental] (24, 1 hour)** test. A glitch sends a report to the authorities.
  - You can't change the owner of a persona or a host. For a file, copy it with Edit File (you own the copy), then delete the original.

---

## 2. Matrix actions (pp. 237–243)

Each action is listed with its type, marks required, test and effect.

- **Brute Force** (Complex · Attack). Marks: none. **Cybercombat + Logic [Attack] v. Willpower + Firewall**.
  - Places 1 mark.
  - Optionally inflicts **1 DV Matrix damage per 2 full net hits** (resisted with Device Rating + Firewall).
  - Declare 2 marks at **−4** or 3 marks at **−10**.
  - Can hop to a grid (vs 4 dice local / 6 dice global). A **successful** Brute Force grid hop doesn't alert the grid.
- **Change Icon** (Simple · Data Processing). Marks: owner. No test. Doesn't fool Matrix Perception.
- **Check Overwatch Score** (Simple · Sleaze). Marks: none. **Electronic Warfare + Logic [Sleaze] v. 6 dice**. On success, the GM tells you your OS at the start of the action, then adds the defender's hits.
- **Control Device** (Variable). Marks: **1 for a Free, 2 for a Simple, 3 for a Standard/Complex** action.
  - The test is whatever the device action normally uses (e.g. Gunnery + Agility for a drone weapon), limited by the normal limit or your **Data Processing**, whichever is lower.
  - If the device action has no test (unlocking a maglock), roll **Electronic Warfare + Intuition [Sleaze] v. Intuition + Firewall**. This counts as a Sleaze action.
  - Multiple devices: free if you own them all and they all do the same thing. Otherwise, split your dice pool.
- **Crack File** (Complex · Attack). Marks: 1. **Hacking + Logic [Attack] v. Protection Rating × 2**. Removes the protection.
- **Crash Program** (Complex · Attack). Marks: 1. **Cybercombat + Logic [Attack] v. Intuition + Firewall**. The named program ends and can't restart until the device reboots.
- **Data Spike** (Complex · Attack). Marks: none. **Cybercombat + Logic [Attack] v. Intuition + Firewall**.
  - **DV = your Attack rating + 1 per net hit + 2 per mark** you have on the target.
  - Matrix damage, resisted with Device Rating + Firewall.
- **Disarm Data Bomb** (Complex · Firewall). Marks: none. **Software + Intuition [Firewall] v. Data Bomb Rating × 2**. Any net hits delete the bomb. Otherwise it goes off.
- **Edit File** (Complex · Data Processing). Marks: 1. **Computer + Logic [Data Processing] v. Intuition + Firewall** (of the host holding the file, or of the file's owner).
  - Each action changes one detail (a short paragraph, one image detail, or 2–3 seconds of audio/video). A continuous edit is one action per Combat Turn.
  - Copying a protected file automatically fails. A data bomb goes off on you.
  - The owner can **protect** a file: **Simple Computer + Logic [Data Processing]**; the hits become the protection rating.
- **Enter/Exit Host** (Complex · Data Processing). Marks: 1. No test. Leaving returns you to the grid you came from.
- **Erase Mark** (Complex · Attack). Marks: **3 on the icon the mark is on**. **Computer + Logic [Attack] v. Willpower + Firewall** (IC uses its rating for Willpower). 2 marks at −4, 3 at −10.
- **Erase Matrix Signature** (Complex · Attack). Marks: none. **Computer + Resonance [Attack] v. Signature Rating × 2**. Requires Resonance. It is a true Matrix action, so it counts toward OS.
- **Format Device** (Complex · Sleaze). Marks: 3. **Computer + Logic [Sleaze] v. Willpower + Firewall**.
  - At its next reboot, the device shuts down for good until its software is replaced: **Extended Software + Logic [Mental] (12, 1 hour)**.
  - Until then it works only mechanically.
- **Full Matrix Defense** (Interrupt · Firewall). Marks: owner.
  - **Add Willpower** (again) to Matrix defence tests for the rest of the Combat Turn.
  - **−10 Initiative**.
- **Grid Hop** (Complex · Data Processing). Requires access to the destination grid. You must exit any host first.
- **Hack on the Fly** (Complex · Sleaze). Marks: none. **Hacking + Logic [Sleaze] v. Intuition + Firewall**.
  - Places 1 mark (2 at −4, 3 at −10).
  - Every 2 full net hits = 1 hit of Matrix Perception.
  - Grid hop vs 4 dice / 6 dice. An **unsuccessful** grid hop doesn't alert the grid.
- **Hide** (Complex · Sleaze). Marks: 0. **Electronic Warfare + Intuition [Sleaze] v. Intuition + Data Processing**. The target loses you. Doesn't work against an icon that has a mark on you.
- **Invite Mark** (Simple · Data Processing). Marks: owner. Offer marks (number, duration, how long the offer stands). The invitee marks with a Free Action.
- **Jack Out** (Simple · Firewall). Marks: owner.
  - **Hardware + Willpower [Firewall] v. Logic + Attack**. The defence roll applies only if you are link-locked; beat each locker with one roll.
  - Reboots your device. Dumpshock if you were in VR.
- **Jam Signals** (Complex · Attack). Marks: owner. **Electronic Warfare + Logic [Attack]**. While you take no other Matrix actions with the device, the hits add to noise for all Matrix actions by or against devices within **100 m**.
- **Jump Into Rigged Device** (Complex · Data Processing). Marks: 3. **Electronic Warfare + Logic [Data Processing] v. Willpower + Firewall**.
  - Requires VR, a rigger adaptation on the device and a control rig.
  - No test if you are the owner or have permission.
  - Can't jump in while someone else occupies the device.
- **Matrix Perception** (Complex · Data Processing). Marks: none. **Computer + Intuition [Data Processing]** (v. Logic + Sleaze against silent icons).
  - **1 fact per net hit.** Examples:
    - the target's type, a rating, damage, programs, commcode or grid;
    - whether a file is protected and at what rating;
    - whether a data bomb is present;
    - the number of marks (owners are recognised only if you've seen them before or have marked that persona);
    - whether a silent icon is within 100 m or in the host;
    - the last action an icon took.
  - Technomancers get **+2**.
- **Matrix Search** (Special · Data Processing). Marks: n/a. **Simple Computer + Intuition [Data Processing]**.
  - Divide the base time by the net hits. On failure you still spend the full time.
  - Inside a host, the base time is 1 minute, for data the host's users access at least occasionally. Archived files need someone with a mark on the file to bring it out.

  | Information is | Threshold | Base time |
  |---|---|---|
  | General knowledge or public | 1 | 1 minute |
  | Limited interest or not publicized | 3 | 30 minutes |
  | Hidden or actively hunted and erased | 6 | 12 hours |
  | Protected or secret | N/A (find and enter the host) | N/A |

  Modifiers: intricate or specialized −1; obscure −2; on another grid −2.
- **Reboot Device** (Complex · Data Processing). Marks: 3. **Computer + Logic [Data Processing] v. Willpower + Firewall**.
  - The device shuts down and comes back at the **end of the following Combat Turn**. You can set a delay; anyone with physical access can override it with the power button.
  - Rebooting your own persona's device: OS = 0, all marks erased, dumpshock if in VR.
  - No test if you own the device. Doesn't work on hosts, living beings, sprites, other personas or link-locked devices.
- **Send Message** (Simple · Data Processing). Marks: n/a (or 1). A short sentence, image or file; a paragraph with DNI. Can open a live feed.
- **Set Data Bomb** (Complex · Sleaze). Marks: 1. **Software + Logic [Sleaze] v. Device Rating × 2**.
  - Bomb rating up to your net hits. Choose whether it deletes the file, and set a passcode. One bomb per file.
  - Triggered by reading, editing, copying, protecting, deleting or re-bombing without the passcode.
  - Deals **(Rating)D6 Matrix damage**, resisted normally.
- **Snoop** (Complex · Sleaze). Marks: 1. **Electronic Warfare + Intuition [Sleaze] v. Logic + Firewall**. Intercept the target's traffic for as long as you keep the mark.
- **Spoof Command** (Complex · Sleaze). Marks: 1 **on the icon you imitate** (none on the target). **Hacking + Intuition [Sleaze] v. Logic + Firewall** (the target's). Works only on devices and agents.
- **Switch Interface Mode** (Simple). Marks: owner. Switch between AR and VR. Leaving VR loses the VR Initiative Dice. Not possible while link-locked.
- **Trace Icon** (Complex · Data Processing). Marks: 2. **Computer + Intuition [Data Processing] v. Willpower + Sleaze**. You know the target's physical location while you keep at least 1 mark. Not usable on hosts or IC.

Errata: Crack File is **removed** from the Sleaze column of the "actions by limit" table (it is an Attack action). The index table on p. 244 lists Crash Program and Data Spike as Simple; the action entries say **Complex**.

---

## 3. Programs and agents (pp. 243–246)

You can't run two copies of the same program. Each running program fills one deck slot.

**Common programs** (80¥, no Availability):

| Program | Effect |
|---|---|
| Browse | Halves Matrix Search time |
| Configurator | Stores an alternate full deck configuration to switch to on reconfigure |
| Edit | +2 Data Processing limit for Edit File |
| Encryption | +1 Firewall |
| Signal Scrub | Rating 2 noise reduction |
| Toolbox | +1 Data Processing |
| Virtual Machine | +2 program slots, but +1 unresisted box whenever you take Matrix damage |

**Hacking programs** (4R, 250¥):

| Program | Effect |
|---|---|
| Armor | +2 dice to resist Matrix damage |
| Baby Monitor | Always know your OS |
| Biofeedback | Your Matrix damage to biological targets also deals equal Stun (cold-sim) or Physical (hot-sim) biofeedback, resisted with Willpower + Firewall. Also applies to failed Attack actions against you. |
| Biofeedback Filter | +2 dice to resist biofeedback |
| Blackout | As Biofeedback, but Stun only |
| Decryption | +1 Attack |
| Defuse | +4 dice to resist data bomb damage |
| Demolition | +1 rating to data bombs you set |
| Exploit | +2 Sleaze for Hack on the Fly |
| Fork | One action against two targets: single roll, both targets' modifiers apply, each defends separately |
| Guard | Extra damage from marks reduced by 1 DV per mark |
| Hammer | +2 DV to Matrix damage you cause (not to rejected-code damage) |
| Lockdown | Personas you damage are link-locked until you stop the program or they Jack Out |
| Mugger | Bonus damage from marks +1 DV per mark |
| Shell | +1 die to resist Matrix and biofeedback damage (stacks) |
| Sneak | +2 dice vs Trace; convergence doesn't reveal your location |
| Stealth | +1 Sleaze |
| Track | +2 Data Processing for Trace, **or** negates Sneak |
| Wrapper | Disguise icons as anything with Change Icon (Matrix Perception reveals them) |

**Agents** (Avail Rating × 3):
- Cost is **Rating × 1,000¥** for Ratings 1–3 and **Rating × 2,000¥** for Ratings 4–6.
- An agent occupies one program slot and uses the device's Matrix attributes.
- Its Rating serves as its attributes. It has Computer, Hacking and Cybercombat at its Rating, and can use the programs running on its device.
- It has its own persona. Attacks on it damage the device (it shares the device's Matrix Condition Monitor).
- It is as smart as a pilot of the same rating.

---

## 4. Hosts and IC (pp. 246–249, 355–356)

**Host ratings:**

| Examples | Host Rating |
|---|---|
| Personal sites, pirate archives, public education | 1–2 |
| Low-end commercial, private business, public libraries, small policlubs | 3–4 |
| Social media, small colleges and universities, local police, international policlubs | 5–6 |
| Matrix games, local corporate hosts, large universities, low-level government | 7–8 |
| Affluent groups, regional corporate hosts, major government, secure sites | 9–10 |
| Megacorporate headquarters, military command, clandestine head office | 11–12 |

- **Host attributes** are Host Rating, +1, +2 and +3, assigned to ASDF in any order. Example: a Rating 4 host might have A5 S4 D7 F6.
- IC shares the host's attributes.
- The inside of a host is separate from the grid. You can still send messages and calls in or out.
- The host is the master of its WAN.
- **Archives** hold unused files; someone with a mark must bring a file out.
- Inside a host, the grid doesn't matter. The public-grid −2 still applies.

**Security response:**
- When a host spots unauthorised activity, it informs its owner (or spider) and launches IC.
- It launches **one IC per Combat Turn, at the start of the turn**.
- Up to **Host Rating** IC can run at once, with **no more than one of each type**.
- Bricked IC vanishes and can be relaunched at the start of the next turn.
- Usually only **Patrol IC** runs 24/7.
- IC and the host **share marks** (per the errata clarification on p. 247) and share spotting.
- IC has its own persona and Condition Monitor and is treated as **hot-sim: 4D6 Initiative Dice**. The core book gives no explicit base Initiative for IC. The usual table practice is (Host Rating × 2) + 4D6, matching its attack pool.
- **Every IC attacks with Host Rating × 2 [Attack]**. Each attack is a Complex Action.
- IC is legal: it never gains an OS. A failed attack damages the IC, as for any Attack action.

| IC | Defence | Effect on a hit |
|---|---|---|
| Acid | Willpower + Firewall | Any net hits: Firewall −1 (cumulative until reboot). At Firewall 0: 1 DV Matrix per net hit. |
| Binder | Willpower + Data Processing | As Acid, but Data Processing |
| Black IC | Intuition + Firewall | **Link-locks**. (Attack) DV Matrix damage, +1 per net hit, +2 per mark, **plus equal biofeedback** |
| Blaster (Grey IC) | Logic + Firewall | (Attack) DV +1/net hit +2/mark Matrix damage, with **Stun-only** biofeedback. Link-locks. |
| Crash | Intuition + Firewall | If it has a mark on you: a random program crashes until reboot |
| Jammer | Willpower + Attack | As Acid, but Attack |
| Killer | Intuition + Firewall | (Attack) DV +1/net hit +2/mark Matrix damage |
| Marker | Willpower + Sleaze | As Acid, but Sleaze |
| Patrol | — | No attack. Matrix Perception on everyone in the host and shares the results. Having a mark is legal; placing one isn't. |
| Probe | Intuition + Firewall | +1 mark for the host and its IC (maximum 3) |
| Scramble | Willpower + Firewall | If the host has **3 marks**: you reboot immediately (dumpshock if in VR) |
| Sparky ("Psycho Killer") | Intuition + Firewall | (Attack) DV +1/net hit +2/mark Matrix damage, with biofeedback |
| Tar Baby | Logic + Firewall | Link-locks. If already locked: +1 mark (maximum 3). |
| Track | Willpower + Sleaze | If the host has **2+ marks**: your physical location is found and usually reported to the authorities |

**Spiders, GOD and demiGODs** (p. 356):
- **Spiders** are security deckers (or technomancers) with owner access. They can command devices, launch or stop IC, raise alarms and shut down the system.
- **G-men** effectively have owner marks on every device on their grid.

---

## 5. Technomancers (pp. 249–259)

**Resonance:**
- Natural maximum = **Essence rounded down**. For every point (or fraction thereof) of Essence lost, current and maximum Resonance drop by 1.
- If Resonance reaches 0, the character loses the Technomancer quality.
- Maximum Resonance with submersion = **6 + Submersion grade**.

**Resonance signatures:**
- Rating = the Resonance of the being that left it. A signature lasts **1 hour × rating**.
- Other Resonance beings detect one with **3+ hits** on Matrix Perception (free extra information). With **5+ hits** they also learn what kind of being or ability left it.
- Conceal your own signature for 1 Combat Turn per hit with Erase Signature.

**Resonance actions** are not Matrix actions:
- They get no VR bonus dice.
- They do **not** add to OS and need **no marks**.
- Almost all of them cause **Fading**.

The actions:
- **Call/Dismiss Sprite** (Simple). No test. The sprite appears at the start of the next Combat Turn.
- **Command Sprite** (Simple). Uses one of the sprite's tasks.
- **Compile Sprite** (Complex). **Compiling + Resonance [Level] v. Sprite Level**.
- **Decompile Sprite** (Complex). **Decompiling + Resonance [Level] v. Sprite Rating (+ compiler's Resonance)**. The p. 256 text gives the limit as [Social]. Each net hit removes 1 task; at 0 tasks the sprite returns to the Resonance.
- **Kill Complex Form** (Complex). **Software + Resonance [Level] v. Complex Form Level + Resonance**. The p. 251 text gives the limit as [Mental]. Each net hit reduces the threading hits; at 0 the form ends. You resist Fading as if you had threaded the form.
- **Register Sprite** (Complex). **Registering + Resonance [Level] v. Sprite Level × 2**.
- **Thread Complex Form** (Complex). **Software + Resonance [Level] v. special**.

**Living persona** (p. 251):
- It is not a device: no storage, no programs, no reconfiguring, can't join a PAN or WAN, no Matrix Condition Monitor (Matrix damage becomes **Stun**).
- AR or **hot-sim only**. Add Resonance to Addiction tests for hot-sim.
- **+2 to Matrix Perception.**

| Living persona attribute | Rating |
|---|---|
| Device Rating | Resonance |
| Attack | Charisma |
| Sleaze | Intuition |
| Data Processing | Logic |
| Firewall | Willpower |

**Threading** (p. 251):
- Choose a **Level up to 3 × Resonance**.
- Threading is affected by noise, other-grid and public-grid modifiers. You can only target icons you have spotted.
- **Sustaining** costs **−2 dice pool per form**. A distraction calls for a Simple **Resonance + Willpower (2)** test. You can't sustain while unconscious.
- **Fading** is resisted with **Resonance + Willpower**. The minimum is **2 DV**.
  - **Physical** if the threading hits exceed your Resonance; otherwise **Stun**.
  - Fading heals only by natural rest.
- Durations: **I** = immediate; **S** = sustained; **P** = permanent once sustained for Level Combat Turns.
- A form with a Device target can also target a persona.
- **Learning a form:**
  - Analyse it with **Software + Intuition [Mental]**. It takes 12 ÷ hits days.
  - Then pay the Karma.
  - You may know at most **Resonance × 2** forms.
  - Learning a complex form costs **4 Karma** (see core-mechanics-and-characters.md).

**Complex forms** (Resonance Library, pp. 252–253). FV = Fading Value, where L = Level.

| Form | Target | Dur. | FV | Effect |
|---|---|---|---|---|
| Cleaner | Persona | P | L+1 | Simple test; each hit reduces the target's OS by 1 |
| Diffusion of [Matrix Attribute] | Device | S | L+1 | Opposed v. Willpower + Firewall; the attribute drops by net hits (minimum 1) |
| Editor | File | P | L+2 | v. owner's Intuition + Data Processing; net hits = Edit File actions' worth of changes |
| Infusion of [Matrix Attribute] | Device | S | L+1 | Level must be ≥ the attribute. +hits, up to twice the normal rating. One per attribute. Ends if the attribute is swapped. |
| Static Veil | Persona | S | L−1 | Simple, threshold 1 (public grid) or 2 (other grids). The OS doesn't rise with time while sustained and the target stays on the grid. |
| Pulse Storm | Persona | I | L+0 | v. Logic + Data Processing; +1 noise to the target per net hit |
| Puppeteer | Device | I | L+4 | v. Willpower + Firewall, threshold 1 (Free) / 2 (Simple) / 3 (Complex). The target performs the chosen Matrix action next. |
| Resonance Channel | Device | S | L−1 | Simple; −1 distance noise to the target per net hit |
| Resonance Spike | Device | I | L+0 | v. Willpower + Firewall; 1 box Matrix damage per net hit, **no resistance** |
| Resonance Veil | Device | S | L−1 | v. Intuition + Data Processing; an illusion. Seeing through it needs Matrix Perception with threshold = net hits. |
| Static Bomb | Self | I | L+2 | v. Intuition + Data Processing of every icon that spotted you; each one you beat loses you (not those with a mark on you) |
| Stitches | Sprite | P | L−2 | Simple; remove 1 box of the sprite's Matrix damage per hit |
| Transcendent Grid | Self | I | L−3 | Simple; you are on all grids (no cross-grid or public-grid penalties, either way) for 1 minute per hit |
| Tattletale | Persona | P | L−2 | Simple; +1 to the target's OS per hit (only if it already has an OS) |

**Sprites** (pp. 254–259):
- Device Rating and Resonance = **Level**. Matrix Condition Monitor **8 + (Level ÷ 2)**. **4D6** Initiative Dice.
- The owner is the compiler, and the sprite carries the compiler's signature. Tracking the sprite (or converging on it) reveals the **technomancer's** location.
- A sprite starts its own OS when compiled. On convergence it simply vanishes.
- **Compiling:**
  - Level up to **2 × Resonance**.
  - **Tasks = net hits.**
  - **Only one compiled (unregistered) sprite at a time.**
- **Fading for compile, register and decompile:** **2 DV per hit the sprite rolled** (hits, not net hits), minimum 2, whether you succeed or not. It is **Physical if the sprite's Level > your Resonance**.
- **A compiled sprite's tasks:**
  - one use of a power (sustaining doesn't cost further tasks unless changed);
  - one Combat Turn of Matrix actions on the same job; or
  - a whole cybercombat until the enemies are beaten or you escape.
  - **Remote task** (another grid, or a host you're not in): afterwards the sprite returns to the Resonance and the remaining tasks are lost.
- **Registering:**
  - Takes **Level hours**, during which neither you nor the sprite can act and its OS doesn't rise.
  - Test: **Registering + Resonance [Level] v. Level × 2**.
  - On success the sprite's OS is erased and **net hits are added to its tasks**.
  - The registered sprite doesn't count toward the one-compiled limit.
  - **Maximum registered sprites ≤ Logic** (errata and p. 256; the character-creation table elsewhere says Charisma).
- **Registered sprite tasks:**
  - anything a compiled sprite can do;
  - **Aid Study:** +Level dice to learning a complex form;
  - **Assist Threading:** +Level dice for one test;
  - **Loaned Task:** obeys another persona;
  - **Remote Task:** it comes back afterwards;
  - **Re-register:** 1 task; on failure all tasks are lost;
  - **Standby:** waits in the Resonance until called;
  - **Sustain Complex Form:** it takes the −2, for Level Combat Turns per task.
- You have a mental link with your sprites while you are online. Sprites can't join a PAN or WAN.
- **Using a sprite power** is a **Standard Resonance action**.

| Sprite | Attack | Sleaze | Data Proc. | Firewall | Initiative | Skills | Powers |
|---|---|---|---|---|---|---|---|
| Courier | L | L+3 | L+1 | L+2 | (L×2)+1, 4D6 | Computer, Hacking | Cookie, Hash |
| Crack | L | L+3 | L+2 | L+1 | (L×2)+2, 4D6 | Computer, Electronic Warfare, Hacking | Suppression |
| Data | L−1 | L | L+4 | L+1 | (L×2)+4, 4D6 | Computer, Electronic Warfare | Camouflage, Watermark |
| Fault | L+3 | L | L+1 | L+2 | (L×2)+1, 4D6 | Computer, Cybercombat, Hacking | Electron Storm |
| Machine | L+1 | L | L+3 | L+2 | (L×2)+3, 4D6 | Computer, Electronic Warfare, Hardware | Diagnostics, Gremlins, Stability |

Sprite skills are rated at Level. Resonance = L.

**Sprite powers:**
- **Camouflage:** hides a file inside another file. It can be found only by Matrix Perception specifically looking for it.
- **Cookie:** **Hacking + Resonance [Sleaze] v. Intuition + Firewall**.
  - A silent cookie file, protected at Level, logs the target's activity (hosts entered, who it communicated with and when, programs used).
  - Net hits set the depth: 1 = a bare outline, 4+ = a detailed report.
  - The file transfers to the sprite at the set time. If the sprite isn't online then, the file is deleted.
  - It can be detected by Matrix Perception on the carrier.
- **Diagnostics:** **Simple Hardware + Level [Data Processing]**. Any hits give **+1 limit**, and +1 die per hit, to someone using or repairing the device (teamwork). This takes the sprite's full attention.
- **Electron Storm:** **Cybercombat + Resonance [Attack] v. Intuition + Firewall**.
  - Deals **(Resonance) DV Matrix damage** on the first hit and on each later action while sustained.
  - Adds +2 noise to the target.
  - Ends if the sprite takes Matrix damage.
- **Gremlins:** **Hardware + Level [Attack] v. Device Rating + Firewall**. Success = the device glitches. **4+ net hits = critical glitch.**
- **Hash:** protects a file so that only the sprite can unprotect it. It lasts up to **Level × 10 Combat Turns**. If the sprite is destroyed while carrying the file, the file is corrupted.
- **Stability:** on a persona or device the sprite has marked, ignore standard glitches and reduce critical glitches to standard glitches.
- **Suppression:** in a host, IC launch is delayed by **(Level ÷ 2) Combat Turns**. Delayed IC can't act or be targeted.
- **Watermark:** an invisible tag visible only to Resonance entities. It can be erased with Erase Matrix Signature.

**Submersion** (p. 257):
- **Cost:** the text on p. 257 says "10 × (Grade × 3)" Karma, but the Karma advancement table (p. 107) gives **10 + (Grade × 3)**, the same as initiation. Use **10 + (Grade × 3)**.
- Grade can't exceed Resonance. If Resonance drops below the grade, the grade drops too, with no refund.
- Each grade gives **one echo** and access to the Resonance Realms.

**Echoes:**
- **Attack, Sleaze, Data Processing or Firewall Upgrade:** +1 to that living-persona attribute. Each can be taken twice.
- **Mind over Machine:** acts as a Rating 1 control rig. Can be taken up to three times in total (+1 rating each time).
- **NeuroFilter:** +1 to resist biofeedback. Can be taken twice.
- **Overclocking:** +1D6 Initiative Dice in hot-sim.
- **Resonance Link:** a one-way empathic link to another technomancer.
- **Resonance [Program]:** mimics one common or hacking program. Can be taken several times, once per program.

---

## 6. Rigging (pp. 260–273)

**Control:**
- Methods: **manual**, **remote** (the Control Device action), **rigger** (jumped in) and **autopilot** (pilot program).
- Override order, highest first: **rigger > remote > manual > autopilot**.
- Once overridden, a lower or equal method can't control the device until the Initiative Pass after the current controller lets go.

**Jumping in:**
- Requirements: a **control rig**, **ownership or 3 marks** on the device, and a **rigger interface** on the device. Drones have one built in; most vehicles need an aftermarket one, except military and police vehicles.
- **Complex Action from AR. Simple Action if already in VR**, or from your meat body if directly connected to the vehicle or RCC.
- Your icon merges with the vehicle's icon.

**Jumped-in rules:**
- **VR:** the control rig makes Vehicle actions count as Matrix actions for bonuses (Vehicle Control, Gunnery and Sensor tests).
  - **Cold-sim: +2D6 (3D6 total) Initiative**, biofeedback Stun.
  - **Hot-sim: +3D6 (4D6 total) Initiative, +1 dice pool** to all Matrix tests, Vehicle actions included (as printed on p. 266), biofeedback Physical.
- **Control rig bonuses** (gear p. 452): **+Rating dice on all Vehicle skill tests**, **+Rating Handling and Speed**, and **Vehicle Test thresholds −Rating** (minimum 1). These apply only while jumped in.
- **Limits:** the device's limits (Sensor, Speed, Handling, and the Accuracy of mounted weapons when the rigger fires them) **+ control rig rating**.
- **Noise:** wireless rigging takes the noise penalty. A direct connection ignores it.
- **Physical damage to the vehicle:** you resist **half (rounded up) of the boxes it takes** as biofeedback damage.
- **Matrix damage to your persona** goes to the first device you used (commlink or RCC). If you are directly connected to the vehicle, the vehicle takes it.
- **Jumping out:** use Switch Interface Mode. With an RCC you can Jump Into Rigged Device straight to another drone on your PAN.
- **Vehicle destroyed while you are jumped in:** dumpshock (6 DV biofeedback).
- **Getting dumped:** happens if the vehicle is destroyed or bricked, if your commlink or RCC is destroyed or bricked, or if your cable is yanked.
  - You suffer dumpshock.
  - The vehicle returns to its pilot at the start of the next Combat Turn. With no pilot it is uncontrolled until someone takes over.
- **While you are jumped in**, attackers can target only you (your persona and its device), not the drone.

**Rigger command console (RCC)** (pp. 266–267):
- An RCC works as a commlink and slaves up to **Device Rating × 3** drones (PAN rules apply: the higher rating defends, and a mark on a slave marks the master).
- **Noise Reduction + Sharing ≤ Device Rating.** Set them at boot; change them with Change Device Mode.
  - Sharing = the number of autosofts run on the RCC that all slaved drones use at once.
  - A drone running its own autosofts can't use the RCC's.
  - A slaved drone not running its own programs uses the RCC's, even beyond its own slots.
- **Data Processing** = VR Initiative and the limit for Command tests. **Firewall** defends the whole network.
- **Group command:**
  - One Simple Action commands one, some or all drones. The drones act on **their** Action Phase.
  - Contradictory commands at the same control level make the drone fail and send an error.
  - You can jump from drone to drone without jumping out.
- **Electronic warfare:** Complex Action, **Electronic Warfare + Logic [Data Processing]**. The hits act as noise reduction for the rest of the Combat Turn.
- **Defences against hackers:** Full Matrix Defense, or Reboot Device on your own drone (it comes back at the end of the following Combat Turn, so land vectored-thrust drones first).
- **Rigger cyberprograms** (from the program list): Encryption, Signal Scrub, Toolbox, Virtual Machine, Armor, Biofeedback Filter, Guard, Shell, Sneak, Wrapper. RCC programs can't be used in decks, and vice versa.

| RCC | Device Rating | Data Proc. | Firewall | Avail | Cost |
|---|---|---|---|---|---|
| Scratch-Built Junk | 1 | 3 | 2 | 2R | 1,400¥ |
| Radio Shack Remote Controller | 2 | 3 | 3 | 6R | 8,000¥ |
| Essy Motors DroneMaster | 3 | 4 | 4 | 6R | 16,000¥ |
| CompuForce TaskMaster | 4 | 5 | 4 | 8R | 32,000¥ |
| Maersk Spider | 4 | 4 | 5 | 8R | 34,000¥ |
| Maser Industrial Electronics | 5 | 3 | 4 | 8R | 64,000¥ |
| Vulcan Liegelord | 5 | 5 | 6 | 10R | 66,000¥ |
| Proteus Poseidon | 5 | 5 | 6 | 12R | 68,000¥ |
| Lone Star Remote Commander | 6 | 6 | 5 | 14R | 75,000¥ |
| MCT Drone Web | 6 | 7 | 6 | 16R | 95,000¥ |
| Triox UberMensch | 6 | 8 | 7 | 18R | 140,000¥ |

**Drones** (pp. 269–271):
- A drone's **Device Rating = Pilot Rating**, and all its Matrix attributes equal it.
- **Pilot programs:**
  - The rating is used for any Mental attribute.
  - When faced with something novel, the pilot makes a **Device Rating × 2** test against a GM threshold. On failure it carries on with what it was doing, or stops and asks.
  - A pilot is tied to its device after about a week.
- **Autosofts:**
  - Rated 1–6.
  - **Slots = Device Rating ÷ 2, rounded up.** Swapping is a **Complex Matrix action**.
  - **Avail Rating × 2, cost Rating × 500¥** (errata).
  - The autosofts:
    - **Clearsight** works as Perception.
    - **Electronic Warfare** works as the skill.
    - **[Model] Evasion** avoids sensor locks.
    - **[Model] Maneuvering** works as Pilot for that model.
    - **[Model] Stealth** works as Infiltration.
    - **[Weapon] Targeting** works as Gunnery for that specific weapon model.
- **Drone tests:**
  - Perception: **Pilot + Clearsight [Sensor]**. Jumped in: **Perception + Intuition [Sensor]**.
  - Infiltration: **Pilot + Stealth [Handling] v. Perception + Intuition [Mental]**. Jumped in: **Stealth + Intuition [Handling]**. Run silent too.
  - Autonomous **Initiative = Pilot × 2 + 4D6** (the book says "3D6 additional", 4D6 total). Jumped in, the drone uses the rigger's VR Initiative.
  - Gunnery: autonomous drones roll **[Weapon] Targeting autosoft + Pilot [Accuracy]**. A jumped-in or remote rigger rolls **Gunnery + Agility** for manual fire (errata). A rigger using sensors with passive targeting rolls Gunnery + Logic [Sensor] (p. 184).
- **Damage:** a drone has two tracks, Physical and Matrix. Filling either destroys or bricks it. Repair Physical damage per p. 145 and Matrix damage per p. 228.

**Sensors** (p. 184):
- **Sensor test:** characters roll **Perception + Intuition [Sensor]**; vehicles roll **Pilot + Clearsight [Sensor]**. Apply the target's Signature modifier to the detecting pool.
- **Sensor defence:**

  | Defender | Test |
  |---|---|
  | Metahuman or critter | Infiltration + Agility [Physical] |
  | Driven vehicle | Infiltration (Vehicle) + Reaction [Handling] (Infiltration dice can't exceed the driver's vehicle skill) |
  | Drone | **Pilot + [Model] Evasion [Handling]** (errata; the printed table said Stealth) |

- **Signature modifiers:**

  | Target | Modifier |
  |---|---|
  | Large and oversized vehicles (trains, construction vehicles, zeppelins, tractor-trailers, airliners) | +3 |
  | Electric-powered vehicles | −3 |
  | Metahumans, critters | −3 |
  | Drones | −3 |
  | Micro-drones | −6 |

- **Passive targeting:** Sensor replaces the weapon's Accuracy as the limit. **Gunnery + Logic [Sensor]**, with the Signature modifier applied.
- **Active targeting:**
  - First make a Sensor test to lock on (Simple Action). The **net hits become a negative modifier to the target's Defense test**.
  - The lock lasts until it is broken. The target breaks it with an **Evade Detection** action, an opposed Sensor Defence test; then you must lock on again.
- Vehicle combat, ramming, chases and the vehicle-test thresholds are in combat.md.

---
Shadowrun is a trademark of The Topps Company, Inc., published by Catalyst Game Labs. This file is a private GM reference: it summarises the mechanics and quotes only short passages where the exact wording matters. It is not a substitute for the rulebook.
