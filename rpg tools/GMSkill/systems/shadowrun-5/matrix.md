# Shadowrun – the Matrix

Open this when a runner hacks, a device is attacked, or a host matters. The booklet covers the Matrix on RotS p. 40-50; hosts and IC come from the core (Core p. 247-248). Keep Matrix scenes short and in the same Combat Turn as everyone else: the decker acts in their own Action Phases while the others shoot.

## Devices, personas, Device Rating

- Every **device** has a **Device Rating** (DR) and two Matrix attributes, **Data Processing** and **Firewall** (RotS p. 44). A **persona** (a user on a commlink or deck) has all four: **Attack, Sleaze, Data Processing, Firewall** (ASDF; RotS p. 40).
- The attribute an action belongs to is that test's **limit**. Attack and Sleaze actions are **illegal** and feed the Overwatch Score (RotS p. 46).
- A failed Attack action hurts the attacker; a failed Sleaze action gives the target a mark on the hacker (below).
- DR at a glance (RotS p. 45): 1 a simple appliance; 2 everyday electronics, most cars and drones, home security; 3 security vehicles and corporate security; 4 high-end and military; 5-6 cutting and bleeding edge.
- A **cyberdeck** assigns its four array numbers to ASDF at boot; a Free Action in your own Action Phase swaps two of them (RotS p. 43). Commlinks and RCCs cannot be reconfigured (RotS p. 54).
- **Unattended device**: where a defence pool calls for a Mental attribute and no owner is there, the DR stands in for it (DR + Firewall against Hack on the Fly; RotS p. 46). A **slaved** device defends with the better of its own and its master's number for each part of the pool (RotS p. 54).
- A deck runs as many programs at once as its Programs rating (RotS p. 71). Programs add small fixed bonuses; read them off the runner's Gear line.

## Modes and initiative

| Mode | Initiative | Notes |
|---|---|---|
| AR | the runner's physical Initiative | sees the world; slowest in a Matrix fight |
| Cold-sim VR | Data Processing + Intuition + 3D6 | biofeedback is Stun |
| Hot-sim VR | Data Processing + Intuition + 4D6 | +2 dice on Matrix actions; biofeedback is Physical |

(RotS p. 43.) In VR the body goes limp (RotS p. 49). Switch Interface Mode is a Simple action; dropping to AR loses the extra dice at once. All decks have hot-sim; plain commlinks need a sim module for VR (RotS p. 70).

**Ruling, hot-sim bonus:** +2 dice for Matrix actions (decking); a rigger jumped in on hot-sim gets +1 die on Matrix, Vehicle, Gunnery and Sensor tests instead (as both books print it for rigging; RotS p. 53, Core p. 266). Do not stack the two.

## Noise, spotting, running silent

**Noise** takes dice off Matrix **actions**, never off defence or resistance (RotS p. 44): 0 within 100 m or by cable, about -1 to 1 km, -3 to 10 km, -5 to 100 km, -8 beyond. Spam and static zones add more. Signal Scrub and an RCC's Noise Reduction take it off; Jam Signals adds the jammer's hits to everything within 100 m (RotS p. 47).

**Spotting** (RotS p. 44-45): any icon within 100 m that is not running silent is seen at once. Farther away, Matrix Perception finds it on the first hit. An icon you have a mark on is always seen. Once spotted, it stays spotted until it Hides from you, reboots or jacks out.

**Running silent** is a Simple action and costs -2 dice on all your Matrix actions. To find a silent icon, first learn one is there (one hit of Matrix Perception answers "is something silent here?"), then win Computer + Intuition [Data Processing] v. Logic + Sleaze; a tie stays hidden. With several, the searcher gets one at random. Marks never run silent.

## Marks

A mark is a foothold on an icon (RotS p. 45). At most 3 per icon; an owner counts as more than 3. Only personas place them. Ways in: be invited (Invite Mark), **Brute Force** (loud) or **Hack on the Fly** (quiet). Marks cannot be handed on and vanish on a reboot or when you leave. Ownership never changes hands by hacking. A mark on a slave is also a mark on its master (RotS p. 54).

The hack in three steps: find the icon, get the marks, act.

## Actions a decker uses most

Our short list; full action list RotS p. 46-49. **A** = Attack, **S** = Sleaze (both illegal), **DP** = Data Processing.

| Action | Type | Marks | Test v. defence | Class |
|---|---|---|---|---|
| Brute Force | Complex | 0 | Cybercombat + Logic [Attack] v. Willpower + Firewall | A |
| Hack on the Fly | Complex | 0 | Hacking + Logic [Sleaze] v. Intuition + Firewall | S |
| Data Spike | Complex | 0 | Cybercombat + Logic [Attack] v. Intuition + Firewall | A |
| Control Device | as the deed | 1 / 2 / 3 | the deed's own test, limit no higher than Data Processing; or Electronic Warfare + Intuition [Sleaze] v. Intuition + Firewall | S when Sleaze limits |
| Snoop | Complex | 1 | Electronic Warfare + Intuition [Sleaze] v. Logic + Firewall | S |
| Spoof Command | Complex | 1 on the owner | Hacking + Intuition [Sleaze] v. Logic + Firewall | S |
| Crack File | Complex | 1 | Hacking + Logic [Attack] v. protection x2 | A |
| Edit File | Complex | 1 | Computer + Logic [DP] v. Intuition + Firewall | DP |
| Erase Mark | Complex | 3 on the bearer | Computer + Logic [Attack] v. Willpower + Firewall | A |
| Format Device | Complex | 3 | Computer + Logic [Sleaze] v. Willpower + Firewall | S |
| Reboot Device | Complex | 3 | Computer + Logic [DP] v. Willpower + Firewall | DP |
| Trace Icon | Complex | 2 | Computer + Intuition [DP] v. Willpower + Sleaze | DP |
| Hide | Complex | 0 | Electronic Warfare + Intuition [Sleaze] v. Intuition + Data Processing | S |
| Matrix Perception | Complex | 0 | Computer + Intuition [DP] | DP |
| Matrix Search | special | 0 | Computer + Intuition [DP] against a threshold | DP |
| Check Overwatch Score | Simple | 0 | Electronic Warfare + Logic [Sleaze] v. 6 dice | S |
| Jack Out | Simple | own | none; link-locked: Hardware + Willpower [Firewall] v. Logic + Attack | – |
| Full Matrix Defense | Interrupt | own | -10 Initiative Score; +Willpower on every Matrix defence this Combat Turn | – |

Notes:

- **Brute Force and Hack on the Fly** place 1 mark; declare 2 marks at -4 dice or 3 at -10 before rolling.
- **Control Device**: 1 mark for a Free deed, 2 for Simple, 3 for Complex. Same orders to several devices you own are free; otherwise split the pool. A drone weapon fired this way rolls Gunnery + Logic (Core p. 183; `rigging.md`).
- **Data Spike** DV = Attack + net hits + 2 per mark held on the target; resisted with DR + Firewall. Hammer +2 DV, Mugger +1 DV per mark.
- **Edit File** changes one small thing; a running loop (a camera feed) must be repeated each Combat Turn. A copy is yours. A data bomb in the file goes off.
- **Erase Mark** of 2 or 3 marks at once costs -4 or -10 dice.
- **Format Device**: on its next reboot the device is dead to wireless; restoring it is Software + Logic (12, 1 hour).
- **Reboot Device**: gone until the end of the next Combat Turn. Not on hosts, living personas, or while link-locked. Rebooting **your own** device wipes your marks, everyone's marks on you, and your Overwatch Score, with dumpshock if in VR (RotS p. 48).
- **Trace Icon** finds the physical place while a mark stays. Not on hosts or IC.
- **Hide** fails while the searcher holds a mark on you.
- **Matrix Perception**: each net hit answers one question (type, a rating, marks on it, files carried, grid). Against a silent icon the first net hit finds it.
- **Matrix Search**: you set the threshold and time, from about 1 hit and a minute for public facts to 6 hits and half a day for buried ones; -1 or -2 dice for obscure data or another grid; net hits divide the time (Browse halves it). Hidden data is not searchable; it lives in a host's archive.
- **Enter or Exit Host**: Complex, 1 mark on the host, no test (Core p. 239).
- **Full Matrix Defense** is the Matrix's defence that costs initiative: send `score_changes` with `by: -10`. It needs 10 left on the score.

**At the Table**: the Test roll takes attribute + skill; set the limit with the stepper to the deck's attribute. Firewall, Sleaze and other device numbers are not attributes on the sheet: for a runner's defence like Intuition + Firewall, pick the attribute and step the dice modifier up by the device number. Hot-sim (+2), running silent (-2), noise and program dice also go on the modifier. Wounds still count on Matrix actions and defences, but not on resistance.

## Noticing hackers

- A **successful Attack action**: the target knows it is attacked, not by whom.
- A **failed Attack action**: every net hit the defender scores is one box of Matrix damage to the hacker, with no resistance roll.
- A **failed Sleaze action**: the target places a free mark on the hacker (so it spots them) and its owner is alerted. If it already has 3, it still raises the alarm. Raise the public **Alarm** counter when the alert reaches someone who acts on it.

## Overwatch Score (secret)

Keep it on the scene counter **Overwatch Score** (gmKept); the players never see it unless it is checked (RotS p. 44).

- It starts at 0 after a fresh boot.
- After **every Attack or Sleaze action**, success or failure, add the hits the defender rolled. (Example from the booklet's own run: one quiet break-in climbed 2, 4, 7, 10, 14.)
- **The clock**: every 15 minutes after the score starts counting, add 2D6, rolled in secret (Core p. 232). A hacker who lingers drifts towards convergence.
- **Check Overwatch Score** is itself a Sleaze action; the 6 dice's hits add to the score too. On a success, reveal the counter (`counters: [{counter: "overwatch", reveal: true}]`) showing the score **before** the check, then hide it again (`reveal: false`) and add the 6 dice's hits.
- The Baby Monitor program shows the score all the time: leave the counter revealed while that runner runs it.
- Rebooting your own device sets it to 0.
- The counter is one per scene. For a second hacker, keep their score in your notes. Never reveal an NPC's score.
- IC attacks are legal and never raise anyone's score (Core p. 248).

### Convergence at 40

1. GOD hits the persona with 12 DV of Matrix damage, resisted with DR + Firewall.
2. The device is forced to reboot: all marks lost, dumpshock if in VR.
3. GOD reports the hacker's physical location to the grid owner and to any host they were in. Real security heads there. (The Sneak program keeps the location hidden.)

Inside a host the score keeps rising, but convergence does not dump them: the host gets 3 marks on the hacker and launches IC. Leaving the host after that converges at once (Core p. 247).

## Matrix damage, biofeedback, dumpshock, link-lock

- **Matrix Condition Monitor**: 8 + DR/2 rounded up; a DR 3 device has 10 boxes (RotS p. 43). No wound modifiers from it. A persona's Matrix damage lands on the device running it. On the runner's sheet it is the optional line `Matrix: 0/10`; fill it from the box.
- **Resist** Matrix damage with DR + Firewall.
- **Bricked** (monitor full): the device stops. In VR the user is dumped, with dumpshock.
- **Repair**: one hour with a toolkit, Hardware + Logic [Mental]; each hit removes a box; the device is offline meanwhile. A glitch leaves a lasting quirk you choose; a critical glitch destroys it.
- **Biofeedback** hurts the user, only in VR: Stun in cold-sim, Physical in hot-sim. Resist with Willpower + Firewall (Biofeedback Filter +2 dice). It goes on the runner's Stun or Physical line.
- **Link-lock**: a biofeedback hit in VR locks the user in. They cannot switch to AR, reboot or leave a host; only a successful Jack Out frees them, with dumpshock (RotS p. 44).
- **Dumpshock**: 6S in cold-sim, 6P in hot-sim, resisted as biofeedback.

## Hosts and IC (core basics)

A **host** is a site with no place in the world; the secrets live in its archives (RotS p. 42, 48).

- **Host Rating** 1-12; its four attributes are the rating, +1, +2 and +3, in whatever order suits the host (Core p. 247). Where a defence calls for a Mental attribute, the host and its IC use the Host Rating.
- **Entering** needs 1 mark on the host. Inside, the host and all its IC share marks and spotting.
- **Response**: once the host notices something illegal, it alerts its owner or spider and starts IC: one per Combat Turn, at the start of the turn, up to its rating in IC at once, no two the same. Bricked IC can come back next turn. Usually only Patrol IC runs all the time.
- **IC** attacks with Host Rating x 2 [Attack] and defends, like everyone, against the attacker's test; each has its own Matrix Condition Monitor; a failed IC attack hurts the IC. Initiative: Host Rating + Data Processing + 4D6 (our ruling; the core sets the hot-sim 4D6).
- **Starter IC** (Core p. 248):
  - **Patrol**: Matrix Perception, no attack. Finds intruders.
  - **Probe**: places marks on the intruder.
  - **Killer**: Matrix damage, figured like a Data Spike.
  - **Black IC**: Matrix damage plus the same again as biofeedback, and link-lock.
  - The others (Acid, Binder, Jammer, Marker, Crash, Scramble, Blaster, Sparky) chip at one attribute, crash programs or force reboots; use them when a host deserves teeth.
- In a fight IC can stand on the board as a `grunt`, with a Condition monitor whose size you set (our ruling; the core gives each IC its own Matrix monitor).

## Technomancers

Out of starter depth: none among the runners; an NPC technomancer works by your fiat (Core p. 249 has the rules).

## What you track secretly

1. The Overwatch Score (on its counter) and any NPC hacker's score, and when each started counting (2D6 more every 15 minutes).
2. The numbers of opposition devices and hosts: DR, ASDF, Host Rating, which IC is loaded and running.
3. Which icons run silent and where; whether a spider is watching.
4. Marks NPC icons hold on the runners. A hacker may see a mark on their own icon, not always how many.
5. Alerts already sent to owners, and the clocks: one IC per Combat Turn, the response team after convergence.
6. NPC Matrix and physical monitors (IC, spider decks, enemy drones).
7. File protection ratings and data bombs until analysed.
8. Search thresholds for Matrix Search.
