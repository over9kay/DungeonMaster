# Playing the Table at a friend's place

The Table plays Barbarians of Lemuria, Fate Core and Shadowrun. Each game comes with the Setup, so a friend's PC
plays the same games, by the same rules, as the PC the Setup was made on.

## What to put on the USB stick (at home)

1. **The installer:** copy the Setup file (`The Table Setup 2.2.0.exe`, about 300 MB) from
   `C:\AIProjects\BarbariansOfLemuria\Installer\` onto the stick. You need it the first time, and again whenever the
   Table at home got a newer Setup (see "When a campaign is refused" below).
2. **The campaign:** start the Table at home. On the start page, press **Export** on the campaign's card and save the
   `.lemuria` file onto the stick.

## At your friend's PC, the first time (about 20–30 minutes)

1. **Install:** double-click the Setup file on the stick. Windows may say "Windows protected your PC": click
   *More info* → *Run anyway*. The Table installs for that Windows user only (no admin needed) and opens. Its
   shortcut is called **The Table**.
2. **Welcome, step 1 (campaigns):** take the suggested folder (`Documents\Lemuria Table`). Campaigns you import
   will live there.
3. **Welcome, step 2 (Claude):** press **Sign in to Claude**. A Claude page opens in the browser: sign in
   with **your own** Claude account and come back. (If your friend uses the Claude app there and is already signed
   in, the Table may simply show "Signed in"; then it plays on *their* plan.)
4. **Welcome, step 3 (speech and pictures):** press **Install** under *Listening and the standard voices*.
   - It downloads about 1–3 GB, takes about 5–10 minutes, and you can already start playing by typing meanwhile.
   - The first time speech starts, it fetches its recognition model (another few minutes).
   - Your friend's PC probably has no NVIDIA graphics card. Then speech uses a smaller model, a bit slower, and
     pictures on that PC aren't offered.
5. **Optional keys:** if you want Cloudflare pictures or the Azure voices there, open **Accounts & keys** and
   enter the same keys as at home. Otherwise pick *GM's own drawings* under Pictures; they need no key.
6. **Optional, another AI as GM:** to play on your Google AI or ChatGPT plan there instead of Claude, open
   **Accounts & keys** and press **Install the Antigravity CLI** (Google) or **Install Codex** (ChatGPT), then sign
   in there with your own account and choose the model in the **GM** menu under **Settings**. ChatGPT's pictures
   need Codex too.
7. **Bring in the campaign:** on the start page, under **Import a campaign**, choose the `.lemuria` file on the
   stick. It stays the game it was.

## Playing there

- Press **Resume** on the campaign's card (or **New evening**).
- The GM's memory of the conversation stays on the PC where it was played. So the first time a campaign is resumed
  on another PC, the GM reads the campaign's chronicle and the last evening's transcript and gives a short recap
  first. Characters, chronicle, pictures and maps are all there.
- **The rulebooks stay at home.** The Table there plays from the games' own rules summaries, which are enough to
  play; the GM just cannot look up a page of the book.
- **Help** in the top bar has **How to play** (the keys and buttons).
- **Which version?** The bottom line of the start page shows the Table's version and the version of each game's
  rules, for example `The Table 2.2.0 · Lemuria 1.8.0 · Fate 1.2.0 · Shadowrun 2.0.0` (Help shows the same on the
  start page; during an evening it shows only the game being played). When both start pages show the same line,
  the two PCs play by the same rules.

## Bringing the campaign home again

1. At your friend's PC, press **Export** on the campaign's card and save it onto the stick (replace the old file).
2. At home, choose that file under **Import a campaign**. The Table says the campaign is already there:
   press **Replace it**. The older copy goes to "deleted campaigns", so nothing is ever lost.

Don't play the same campaign in both places without bringing it back and forth in between: the copy you import
last wins.

## The next times at your friend's place

Nothing to install again, unless the Table at home got a newer Setup: bring the newest `.lemuria` file,
**Import a campaign**, **Replace it**, play.

## When a campaign is refused

A campaign file says which game it is and which version of that game's rules it was played with. The Table on
the other PC refuses it, in a plain sentence, when it does not have that game, or has older rules for it. Then
install the newest Setup on that PC (over the old one: the campaigns and settings there stay), and import the
file again.

A Table from before version 2.0.0 refuses every Fate or Shadowrun campaign file ("not a campaign from the
Table"), and reads Lemuria ones as before.

## If something goes wrong

Open **Accounts & keys**, then **Help**, then **Copy log**, and paste the log into a message to whoever helps you.
