# The Table

A window for playing tabletop roleplaying games (*Barbarians of Lemuria*, *Fate Core* and *Shadowrun*) with
Claude (or Google's Gemini, or ChatGPT) as Game Master, for 1 to 6 players at one screen and one keyboard. Inside, the program is still called
"Lemuria Table" in places (its data folder `%APPDATA%\Lemuria Table`, the `.lemuria` campaign files).

## Start and stop

**In its own window (the usual way on this PC):** double-click `The Lemuria Table` (the shortcut) in the `rpg tools`
folder. The Table opens in a window of its own, with no black window. **Quit**, or closing the
window, saves the evening and stops everything. Starting it again while it is open just brings
the window to the front. What the Table would write to a black window goes to
`%APPDATA%\Lemuria Table\logs\table.log` instead. The window keeps its own layout, zoom and
microphone/voice choices, separate from the browser's. Only one Table runs at a time: in the
window or in the browser, not both.

**Installed with the Setup (for example at a friend's place):** start *The Table* from the
Start menu or the desktop icon (a Setup before 2.0.0 called it *The Lemuria Table*). It is the same window. How to install it there:
`rpg tools\Playing at a friend's place.md`.

**In the browser:**

- **Start:** double-click `Start the Table.cmd` in the `rpg tools` folder. A black window opens
  and, a moment later, your browser shows the Table at http://localhost:4747.
- **Quit:** press **Quit** at the top right of the start page and confirm. The Table stops,
  the black window closes and the browser tab closes itself (in a browser that does not
  allow a page to close its own tab, it shows "The Table is closed" and you close it).
- **Stop:** or simply close the black window. The evening is saved as you play, so nothing is lost.
- If the browser tab is closed by accident, open http://localhost:4747 again; the evening is still there.

## Playing

0. To remove a campaign you no longer want, press **Delete** next to it on the start page and
   confirm. Its folder is moved to `%APPDATA%\Lemuria Table\deleted campaigns`, so nothing is
   lost: to get a campaign back, move its folder from there into the campaigns folder again (on
   this PC `BarbariansOfLemuria\Campaigns`, on a new PC usually `Documents\Lemuria Table`) and remove the
   "(deleted …)" part of its name. To free the space for good, delete it from there.
1. A new saga starts in English without the GM asking; write in German (or anything
   else) and the GM carries on in your language.
   Pick the saga and tick who is at the table tonight. A player without a hero is added by
   name; the GM creates the hero with them.
2. **Start a new evening** begins with a recap. **Resume last evening** continues exactly
   where you stopped, with the chat restored.
3. The table has three areas side by side: the **players** on the left, the **GM's story**
   in the middle, **maps and pictures** on the right. Across the whole bottom lies the
   **Everyone** frame, where the table speaks as one. Drag the bar between two areas to
   make them wider or narrower, and the bar above the Everyone frame to make it higher or
   lower (or click a bar and use the arrow keys); a double-click on a bar puts all sizes
   back. The sizes are remembered. In a narrow
   window the players sit below the story instead and the pictures open from the
   **Pictures** button.
   **Keys** in the top bar lists which keys do what.
   Each player types into their own box; **Tab** moves to the next box. The **Everyone** frame
   at the bottom is for what the whole table says or does together. **Enter** sends
   everything that has been typed or spoken, from every box, to the GM. **Shift+Enter** makes
   a new line.
4. Click a hero's **name** to open their character sheet. It and the numbers beside the name (Lifeblood and Hero
   Points in Lemuria, fate points and stress in Fate, the condition monitors and Edge in Shadowrun) update by
   themselves when the GM changes them. Move the mouse over a number to show its − and + (on a touch screen tap
   the number; with the keyboard, Tab reaches them).
   After sending, the keyboard leaves the text box by itself (as after **Esc**), so the
   talk keys work at once.
5. **Stop** interrupts a GM reply (it can take up to ten seconds to react).
6. **Leave table** goes back to the start screen. The evening stays saved.
7. **GM** (under **Settings**) chooses which AI and which model plays the Game Master. The
   menu has a part for each AI this PC can use:
   - **Claude**: Fable, Opus, Sonnet, Haiku and the others your Claude login offers.
   - **Google**: the Gemini models your Google AI plan offers, once Google's Antigravity CLI
     is installed and signed in on this PC (see *Accounts & keys*). Until then the part
     shows a greyed-out line that says what is missing.
   - **ChatGPT**: the models your ChatGPT plan offers, once OpenAI's Codex is installed on
     this PC and signed in with your ChatGPT account (see *Accounts & keys*). Until then the
     part shows a greyed-out line that says what is missing.

   *Usual* is the model this PC normally uses for that AI (the menu names it after the GM's
   first reply). You can change it at any time while playing; the change counts from the
   GM's next reply. Another model of the same AI carries the story on unbroken. Another AI
   has no memory of the evening yet, so its first reply starts with a short recap from the
   saga's record; points to go back to from before the change are gone. Bigger models tell
   richer stories but use up the plan's allowance faster; smaller ones are quicker and
   more frugal. The choice is remembered.
8. **The bar at the top** (Mic, GM voice, Settings, Help, and on the start page **Accounts
   & keys**) is the same on the start page and at the table, so everything can be set before
   the evening begins. **Help** explains the keys and buttons in short.

## Taking a saga to another PC

- **Export** next to a saga on the start page saves the whole saga (heroes, chronicle,
  pictures, maps, transcripts) as one `.lemuria` file, for example onto a USB stick.
- **Import a saga…** on the start page brings such a file in. If the saga is already there,
  the Table asks: **Replace it** (the copy on this PC is moved to deleted campaigns first, so
  nothing is lost) or **Keep both** (the imported one gets its own folder).
- The GM's memory of the conversation stays on the PC where it was played. The first time a
  saga is resumed on another PC, the GM reads the saga's files and gives a short recap first.
- The whole how-to, step by step: `rpg tools\Playing at a friend's place.md`.

## A new PC, and when the campaigns folder is missing

- **Welcome:** the first time the Table starts on a PC, it asks where the sagas should be kept
  (suggested: `Documents\Lemuria Table`), signs in to Claude from the window (**Sign in to
  Claude**), and offers speech and pictures to install. Everything can be skipped and done
  later in Accounts & keys.
- **Repair:** if the campaigns folder cannot be found (for example a USB drive that is not
  plugged in), the Table says so. Plug the drive in and press **Try again**, or press
  **Choose another folder…**.

## Going back

Every message in the story has a **↶ Go back to here** button (move the mouse over the
message). It takes the whole campaign back to that point, to continue from there:

- On a **GM message**: the story stands as it did when the GM had finished that reply.
  Everything after it is undone.
- On a **players' message**: back to just before it was sent. The message and everything
  after it is undone, and its words are put back into the players' boxes to change or send
  again.

The button asks once more before it acts, and it waits while the GM is answering (press
**Stop** first). Going back undoes three things together: the chat, the GM's memory (it
truly no longer knows what came after) and the campaign's files (`party.md`, the
chronicle, the GM's notes, the looks, the current map) as they were at that point.
Claude and ChatGPT cut their memory back to that point. Google cannot, so when Google plays
the GM it starts afresh after going back, with a short recap of the story up to that point.

- **What was undone is kept.** Each time, an entry is added to `undone.md` in the campaign
  folder: when, back to which message, and the full text of everything taken back. The GM
  cannot read that file. The campaign files as they were just before going back are kept
  too, in `%APPDATA%\Lemuria Table\undo-history\<campaign>\undone-…`.
- **Pictures stay.** A picture painted in an undone scene remains in the pictures folder
  and in the history panel.
- **Where the button is missing:** on the newest GM reply (nothing to undo), on a reply
  that was stopped or failed, on pictures and notices, and on messages from evenings
  played before this was added. **Start a new evening** begins a new chat and clears the
  restore points of the last one; **Resume last evening** keeps them.

## Dice and fights

- **Roll** in your box rolls the game's usual dice (Lemuria's Task Roll, Fate's four dice, a Shadowrun pool). The
  arrow beside it opens a tray next to the box with everything else the game rolls, with the numbers from your
  sheet already filled in. The result shows as a card in your box and goes to the GM with the next round; the GM
  reads it against the target, the Table only rolls and shows. A roll that has not gone to the GM yet can be taken
  back. Where the game allows it, a roll can be changed after it is seen (an invoke in Fate, Edge in Shadowrun);
  the Table takes the cost from your sheet and refuses when it cannot be paid.
- **The GM's own rolls** appear in the story, so everyone sees them; the GM can also roll in secret.
- **Fights:** when the GM opens a fight, the right-hand area gets a tab for it (headed with the game's word and
  the round, such as "Fight · Round 2") that shows every opponent with what the game counts on them, the order of
  action, and the scene's tags, counters and zones, as the game has them. A click on a track changes one number or
  one box, as on a hero's box. The fight gets the whole height; the **Map** tab beside it holds the maps and
  pictures and says "new" when one comes in during the fight.

## Background sound and the look

- **Sound** in the top bar turns the background sound on or off (its volume is under Settings). The GM sets the
  scene, a tavern, a storm, a city street at night, as the story moves, and you can pick another scene yourself. It
  turns quieter while the GM speaks or a player talks. Each window keeps its own choice.
- **The look** of the page follows the game: torchlit for Lemuria, lantern for Fate, neon for Shadowrun. A campaign
  can take another look from the menu on its card on the start page (the three dots), or under Settings during an
  evening.
- **World** in the top bar shows the campaign's `world.md` when the game keeps one (Fate: the world the group made,
  its issues, faces and places).

## The GM skill

The Game Master's instructions are the folder `rpg tools\GMSkill`: `SKILL.md` is the part
for every game, and each game has its pack in `systems\` (next section). At the start of
every evening the Table reads the folder and hands the GM the part for every game and the
pack of the saga's game, as text. Skills installed for Claude on the PC play no part at the
Table, so the GM and the screen always go by the same pack. An installed copy of the Table
carries its own copy of the folder (made from `GMSkill` when the Setup is built).

- **Found:** play as always.
- **Not found:** the evening still starts, with a red warning that the GM plays without
  its rules.

The folder is only read by the Table, never changed. For ordinary chats with Claude, without
the Table, the same folder is installed as the skill `tabletop-game-master` in
`C:\Users\<you>\.claude\skills\`.

Until 2026-12-06 the GM played by a single skill for Lemuria alone,
`barbarians-of-lemuria-dungeon-master`. A skill folder that still holds that one (an old
backup) is played as it was then: by the installed skill when there is one, otherwise by the
folder's own text, which the chat says in one line at the start of the evening.

## The games' packs, and which game a saga is played with

Everything the Table and the GM know about one game is that game's **pack**: a folder in
`rpg tools\GMSkill\systems`. There are three: `bol` for Barbarians of Lemuria, `fate` for Fate Core and
`shadowrun-5` for Shadowrun, Fifth Edition. More games come as more packs.

- A saga says which game it is in a small file in its own folder, `campaign.json`. A new saga
  gets it when it is made. Your sagas from before the packs have no such file and are played
  as Barbarians of Lemuria, exactly as before; nothing is written into their folders.
- The file travels with the saga when you export it.
- When a saga cannot be played, the start page says why in one line under its name, and the
  Start button stays off: its `campaign.json` is damaged, or it belongs to a game whose pack
  is not on this PC. You can still export or delete it. Nothing is guessed: a saga whose file
  cannot be read is never quietly played as another game.
- When a pack itself has a mistake, the start page says so in one line that names the pack.
  The other games go on working. Once you have put the mistake right, press **Look again** on
  the start page (or just come back to the window): nothing needs to be restarted.

## Your rulebooks

The GM knows each game's rules from the summary in that game's pack. With your own rulebook
at hand it can also look things up in the book itself: a rule the summary leaves out, exact
wording, a creature's numbers, a table. It then names the page ("rulebook p. 67").

1. Put the rulebook's PDF into the rulebooks folder: `Rules` beside `Campaigns` (a subfolder
   such as `Rules\BarbariansOfLemuria` is fine).
2. On the start page press **Rulebooks**. Every book a game's pack knows is listed with its
   title, its edition, and a line that says which printing is the right file.
3. Press **Choose the PDF** and pick the file (type part of its name when there are many).
   The Table reads it once, which takes a moment, and then shows the book as "At hand".

What happens: the Table writes the book's text into a folder of its own inside your rulebooks
folder, `Rules\.text\<game>\<book>`, one small text file per page, named by the printed page
number (`p0067.txt` is page 67). The GM reads and searches those files. Nothing leaves this
PC, nothing is installed, and your PDF is never changed. The text is not in git and not
in a Setup. You can delete `Rules\.text` at any time: choosing the book again makes it anew.

- **Only the edition the pack knows is taken.** The pack's page numbers must match the book.
  A file with another number of pages is refused, with a line that says so. For Lemuria the
  right file is the Mythic+ edition as a PDF of 234 pages.
- **A scanned book** (pictures of pages, no text in them) cannot be read, and the Table says so.
- **Take it away from the Game Master** removes the text and the choice. Without a book the
  GM rules from the pack's summary, as before.
- **Between evenings only.** The Rulebooks button is on the start page; end the evening to
  change a book.
- When a chosen book is not at hand as an evening starts (its PDF was moved, renamed or
  replaced, its text was deleted, or the Table is still reading it), the evening says so in
  one line and the GM rules from the pack's summary that evening. Open the Rulebooks page
  afterwards: the Table makes the text again when it can, and otherwise the page says why
  not (a PDF that was moved or renamed has to be chosen again).
- When you start an evening while the Table is still reading a file you just chose, that
  file is not taken, and the table says so. Choose it again after the evening.
- When you replace the PDF with another file of the same name, the Table notices at its next
  start, or when you open the Rulebooks page, and reads it again.
- Which file is which book is kept in this PC's settings, so another PC chooses its own.

## Accounts & keys

**Accounts & keys**, at the top right of the start page, shows every sign-in and key the
Table uses and whether each one works right now:

- **Claude** (the Game Master) runs on the Claude sign-in of this PC. The page shows whether
  it is signed in and on which plan, and has a button to Claude's own settings page, where
  the subscription is managed. No developer key is used; if the page ever finds one (which
  would be billed per use), it says so.
- **Google** (the Game Master, if you choose it) runs on Google's Antigravity CLI and the
  Google account signed in there, so a Google AI plan (Plus, Pro or Ultra) is used, never a
  key billed per use. The page says whether the CLI is installed and signed in, and how much
  of the plan's included use is left and when it is full again (Google AI Plus includes only
  a small weekly amount). Not installed: **Install the Antigravity CLI** opens a window in
  which winget, Windows' own installer, fetches it (or **Get it from Google** opens Google's
  download page). Not signed in: **Sign in to Google** opens a window where the CLI signs in
  through the browser. When that window closes, the page checks again by itself. (The older
  Gemini CLI no longer works with Google AI plans, so the Table does not use it.)
- **ChatGPT** (the Game Master, if you choose it, and the best pictures) runs on OpenAI's
  Codex and the ChatGPT account signed in there, so your ChatGPT plan is used, never a key
  billed per use. The page says whether Codex is installed and signed in, on which plan, and
  how much of the plan is left in its windows (a few hours, and the week). Not installed:
  **Install Codex** opens a window in which OpenAI's own installer fetches it (or **Get it
  from OpenAI** opens its page). Not signed in: **Sign in to ChatGPT** opens a window where
  Codex signs in through the browser. When that window closes, the page checks again by
  itself.
- **Cloudflare** (quick pictures) and **Microsoft Azure** (natural narrator voices) need a
  key. Type it in and press **Store key**: it is checked first and stored only if the
  service accepts it, so a mistyped key never replaces one that works. It is used from
  then on, no restart needed. **Remove key** takes it off this PC again. A stored key is never shown
  again, in the window or anywhere else; the page only says whether it works. (The keys
  live in `cloudflare.env` and `azure.env` in `%APPDATA%\Lemuria Table`.) For Azure the page also shows how
  much of the month's free allowance is used.
- **This PC**: whether speech and the picture maker are installed, with **Install** and
  **Remove** buttons. They need no account. Before installing, the page lists what will be
  downloaded and under which licence. One install runs at a time; you can keep playing by
  typing meanwhile. **Remove** takes away only what the window installed.
- **Help**: **Copy log** copies the Table's log, to paste into a message to whoever helps you
  when something goes wrong.

**Check again** asks all of them afresh. Nothing on this page costs anything.

## Pictures

**The GM shows new things by itself.** When an important character, a notable item or a
new area enters the story, the GM puts a picture of it into the same reply without being
asked (one per reply, with whatever the *Pictures* switch is set to), and a map on top
where positions matter. You can still ask for any picture yourself.

Ask the GM for a picture in your own words ("paint the room", "show us the monster",
"a picture of Wolf on the roof"). It takes about 15 seconds, then appears in the chat and in
the *Map & pictures* panel. Click a picture to see it large. The GM may also paint a big
moment by itself now and then.

- **When a picture misses the scene:** say so ("the serpent is missing, paint it again").
  The GM gives the painter the scene in short pieces (the main thing first, then the place,
  who else is there, the viewpoint, the light and the mood) and will repaint it more simply.
  The painter manages three or four things in one picture; a crowded scene loses some.
- **Fine pictures:** ask for "a fine picture" (or "an important picture") at a big moment.
  In *Automatic* it is then painted by ChatGPT (a minute or two), or by Cloudflare's better
  painter when ChatGPT cannot. There are four fine pictures an evening.
- **What was asked for:** next to every picture lies a small text file with the same name
  ending in `.prompt.txt`. It holds the exact words sent to the painter, useful when a
  picture came out wrong.
- **Heroes in wide scenes** are painted from their written looks; their portrait is used
  only when a hero is seen up close, because it otherwise turns every scene into a pose.
- **Where pictures are painted** (the *Pictures* switch in the top bar):
  - *GM's own drawings*: no painter at all; the GM draws each picture itself from simple
    shapes, in a clear storybook style (see "The GM's own drawings" below). At once, no
    limit, no account, and the only source that can put readable writing into a picture.
  - *Cloudflare simple*: quick pictures, heroes stay recognisable, about 12 seconds each,
    about 80 a day on the free allowance.
  - *Cloudflare fine*: every picture with Cloudflare's bigger model, which follows the
    described scene more closely. It costs about fourteen times as much of the same free
    daily allowance, so only some six a day; when the day's allowance is used up the chat
    says so, and you switch to another choice. Hero portraits still use the simple model.
  - *ChatGPT (best, slow)*: every picture is painted through Codex, OpenAI's assistant,
    on the ChatGPT sign-in of this PC. By far the best pictures and the most faithful to
    the scene, but each takes a minute or two (the chat says so while you wait). It counts
    against your ChatGPT plan's own limits; nothing is billed. When ChatGPT cannot paint
    (limit reached, not signed in), a quick painter takes over and the chat says so. Hero
    portraits are still painted by the quick painters. Needs OpenAI's Codex on this PC,
    signed in with your ChatGPT account (see *Accounts & keys*). The installed copy of the
    Table (the Setup) does not bring Codex along: install it there from Accounts & keys.
  - *This PC*: simpler pictures made on your own graphics card, about 4 seconds each (the
    first one of an evening takes about 20 seconds while it loads), no limit and no filter.
    Heroes are painted from their written looks only, so they look different each time.
    Needs the picture maker installed (Accounts & keys → **Install**) and an NVIDIA graphics
    card. It is not installed on this PC since 2026-11-29.
  - *Automatic* (the default): Cloudflare for ordinary pictures and ChatGPT for the fine
    ones, and this PC (if the picture maker is installed) whenever Cloudflare cannot paint,
    for example when the day's allowance is used up. The chat says so when that happens.
- **Free allowance:** roughly 70 to 95 pictures a day, from Cloudflare's free tier. It resets
  at 01:00. When it is used up the Table says so and the game goes on in words. Nothing is
  charged unless the Cloudflare account is upgraded to a paid plan.
- **Your heroes' looks:** each hero has a written description and a reference portrait, so
  they look the same from picture to picture. To set or change them, tell the GM how the hero
  should look ("give Wolf a red beard and a scar"); it stores the look and paints a new portrait.
- **Labels and writing** inside pictures come out garbled, so the GM puts names in the
  caption instead. For the same reason pictures are not used for accurate maps.
- **Where they are kept:** `<campaign>\pictures\<date>\`, portraits in
  `<campaign>\pictures\heroes\`, looks and the art style in `<campaign>\looks.json`. The first
  line of `looks.json` ("style") is the art style used for every picture; edit it to change
  the look of the whole saga.
- **The local picture maker** (model: SDXL-Turbo, about 7 GB) is installed with **Install**
  on Accounts & keys; the software and the model then live in
  `%LOCALAPPDATA%\Lemuria Table\addons\pictures`, and **Remove** frees all of it. It starts
  only when a local picture is first wanted and uses the graphics card only while painting.
  (The older hand-made setup on this PC was removed on 2026-11-29; how it was made is in
  `rpg tools\docs\DEVELOPING.md`.)
- **The key** for Cloudflare is in `%APPDATA%\Lemuria Table\cloudflare.env`. The GM cannot read
  that file. Without it, the Table still works, just without Cloudflare pictures.

## Maps

Ask the GM for a map ("draw a map of this place", "where is everyone standing?"). Unlike a
picture, a map is drawn by the Table itself from what the GM knows, so rooms, walls and
doors are exactly where the story says they are.

- **What is on it:** rooms and corridors with their names, doors (a padlock dot for locked,
  a dashed outline for a secret door you have found, a dotted line for an open archway),
  small pictures of things such as stairs, tables, chests, barrels, bookshelves, treasure
  and trees, and a little figure for every hero, companion and visible enemy: warriors,
  guards, archers, rogues, sorcerers, priests, nobles, brutes, beasts, mounts, flying
  things, serpents, giant insects, undead and demons. The colour of a figure and its base
  says whose side it is on: blue is a hero, green an ally, red a foe, grey anyone else.
  The list at the bottom says who each figure is. If a figure does not fit, tell the GM
  ("draw Wolf as an archer").
- **Only what you know:** undiscovered rooms and hidden enemies are not shown. The map grows
  as you explore.
- **It changes in place:** when people move or something is discovered, the same map is
  redrawn; it does not fill the chat with copies. The *Map & pictures* panel always shows the
  map that last changed, or the newest picture. Click it to see it large.
- **Not only dungeons:** streets, ships' decks, clearings and beaches work too.
- **Where they are kept:** next to the pictures, in `<campaign>\pictures\<date>\`, as a
  drawing (`.svg`, opens in any browser) and its data (`.json`).
- Maps cost nothing and have no daily limit.

## The history of maps and pictures

The **Map & pictures** panel on the right keeps everything that has been posted in the
campaign: every map, painted picture, drawing, inventory sheet and hero portrait, from
this evening and from all earlier ones. The chosen one is shown large at the top; below it
are small copies of all of them, newest first and grouped by day. Click a small copy to
bring it up, use **‹** and **›** to go one back or forward, and **Newest** to return to the
latest. Click the large picture to open it full size; there the **left and right arrow
keys** go through the history too. A new picture always comes to the front; a map that
merely moves does not pull you away from an older picture you are looking at. In a narrow
window, where the panel is hidden, a **Pictures** button in the top bar opens the same
history.

## The GM's own drawings

The GM can draw a picture itself, from basic shapes, the way it draws the inventory
sheets: a scene, a place, a creature or a person in a simple storybook style, with a
caption and, where it helps, readable names and signs. It appears at once, costs nothing
and has no limit.

- Ask for one at any time: "draw us the gate yourself", "zeichne uns die Szene selbst".
- Or set the *Pictures* switch to **GM's own drawings**: then every picture you ask for is
  drawn by the GM and no painter is used. (Hero portraits for the painters are the one
  exception.) Switch back whenever you like, also in the middle of an evening.
- If a drawing misses, say what is wrong and the GM draws it again.
- Drawings are kept with the pictures, in `<campaign>\pictures\<date>\`, as `.svg` files
  that open in any browser.

## Inventory sheets

Ask the GM to show your inventory ("draw our inventory", "zeig uns unsere Ausrüstung").
You get a sheet with one card per thing, grouped by who carries it: a small drawing the GM
makes itself out of basic shapes, the thing's name, how many, and a few words of
description in real, readable writing. It appears in the chat and the side panel like a
map; click it to see it large. It costs nothing and has no daily limit. If a drawing does
not look like the thing, say so and the GM draws it again. Sheets are kept with the
pictures, in `<campaign>\pictures\<date>\`.

## Speech

Speech runs entirely on this PC; nothing is sent anywhere and no audio is saved. It needs
about half a minute after starting the Table to warm up; until then the buttons are greyed
out and say why. If speech ever fails, you can always keep playing by typing.

- **Group microphone:** with the Mic on, **hold Space** and anyone (or everyone) speaks; let
  go when done. The words land in the *Everyone* box and count for the whole table. The GM
  works out from what was said who does what.
- **Mic** (top bar): switch it on, then each player **holds their number key (1–6)** while
  speaking and lets go when done. The words land in that player's box, where they can be
  corrected before sending. The little number on each lane is also a hold-to-talk button
  for the mouse. German and English both work.
- **Number keys and typing:** while you are typing in a text box the number keys type
  numbers. Press **Esc** to leave the box, and they are talk keys again.
- **GM voice** (top bar): the GM reads its narration and what characters say aloud, in
  German or English to match the text. Dice lines, status lines and tables are shown but
  not read.
- **Speed slider** (next to GM voice): changes how fast the GM speaks, immediately.
- **Voices** (top bar): choose the narrator for German and for English: the standard voice
  on this PC, or an online Azure voice (see below). Pick one in the menu and press **Listen**
  to hear it; it only becomes the narrator when you press **Use** (the voice in use has a ✓).
  The choice is remembered.
- **Interrupting:** holding a talk key pauses the GM; it carries on when you let go.
- The first time you talk, the browser asks for permission to use the microphone. Allow it.
- Use one browser tab for the Table. A second tab would read the GM aloud a second time.

### Online voices (Microsoft Azure, free)

More natural-sounding narrators, made over the internet by Microsoft's speech service. They
appear in the *Voices* menu under "Online" once the key is filled in. Good to know:

- **Free amount:** 500,000 characters a month on Azure's free tier (F0), roughly two to four
  evenings a week. The Table keeps its own count and stops using the online voice at 450,000,
  so nothing can be charged even if the account were on a paid plan by mistake. The *Voices*
  panel shows how much is used. The count starts again each month.
- **When it cannot speak** (allowance used up, no internet, wrong key) the chat says so and a
  voice on this PC speaks instead.
- **Privacy:** what the GM says aloud is sent to Microsoft to be spoken. Your microphone is
  not; listening still happens on this PC.
- **Setting it up (once):**
  1. Go to https://portal.azure.com and sign in with a Microsoft account (create a free
     Azure account if asked; Microsoft may ask for a card to check your identity).
  2. In the search bar at the top type **Speech** and choose **Speech services**, then
     **Create**.
  3. Pick any name, a region near you (for example *West Europe*) and, under **Pricing
     tier**, **Free F0**. Press **Review + create**, then **Create**.
  4. Open the new resource and choose **Keys and Endpoint** on the left. Copy **KEY 1** and
     note the **Location/Region**.
  5. In the Table, open **Accounts & keys**, paste KEY 1 and the region under *Microsoft
     Azure* and press **Store key**. It is checked first and works at once, no restart
     needed. Do not share the key or paste it anywhere else.
- The GM cannot read the key.

### Installing or reinstalling speech

Speech is installed with **Install** under *Listening and the standard voices* on Accounts &
keys (the welcome on a new PC offers the same button). It downloads about 1 to 3 GB, less on
a PC without an NVIDIA card, and lives in `%LOCALAPPDATA%\Lemuria Table\addons\speech`, with
its voices in `addons\speech\voices`. **Remove** takes it away again.

**This PC is different:** its speech was set up by hand before the Install button existed. It
lives in `rpg tools\table-app\speech\.venv`, with the two standard voices in
`rpg tools\table-app\speech\voices`. It works as it is. How to rebuild it by hand is in
`rpg tools\docs\DEVELOPING.md`; pressing Install instead would download everything again.

Any other Piper voice put into the voices folder (its `.onnx` and `.onnx.json` file, German or
English) shows up in the *Voices* menu after a restart.

## Where things are

| What | Where |
|---|---|
| A campaign's heroes, chronicle and GM notes | its own folder in the campaigns folder (on this PC `BarbariansOfLemuria\Campaigns`), e.g. `The Dreamwine of Urceb` |
| Your rulebooks | `Rules` beside `Campaigns` (on this PC `BarbariansOfLemuria\Rules`). The GM reads only the text of the books chosen on the **Rulebooks** page, in `Rules\.text` |
| Transcript of each evening | `<campaign>\transcripts\` (one file per evening) |
| Pictures, maps and drawings | `<campaign>\pictures\` |
| Saved state of the last evening | `<campaign>\table-state.json` |
| Settings, keys, Azure usage | `%APPDATA%\Lemuria Table`: `settings.json`, `cloudflare.env`, `azure.env`, `azure-usage.json` |
| Which folder holds the campaigns | `%APPDATA%\Lemuria Table\config.json` (`campaignsFolder`) |
| Copies for going back, deleted campaigns | `%APPDATA%\Lemuria Table\undo-history`, `%APPDATA%\Lemuria Table\deleted campaigns` |
| The Table's log | `%APPDATA%\Lemuria Table\logs\table.log` (Accounts & keys → Help → **Copy log**) |
| Speech and pictures installed with **Install** | `%LOCALAPPDATA%\Lemuria Table\addons` (on this PC speech is in `rpg tools\table-app\speech` instead) |
| The newest Setup, for another PC | `C:\AIProjects\BarbariansOfLemuria\Installer\` |

`gm-notes-SPOILERS.md` in a campaign folder is for the GM only. The Table never shows it.

## Settings (`settings.json` in `%APPDATA%\Lemuria Table`)

- `"model"`: the GM's AI and model. It is set by the **GM** menu in the window; `null` means
  the Claude model this PC normally uses, `"google"` the usual Google model,
  `"google:<model>"` one Google model, `"chatgpt"` the usual ChatGPT model, and
  `"chatgpt:<model>"` one ChatGPT model.
- `"sendImmediately"`: `false` collects everybody's line and sends the round together.
  `true` sends each player's line the moment they press Enter.
- `"pictures"`: where pictures come from (`auto`, `cloudflare`, `cloudflareFine`, `local`,
  `chatgpt`, or `claude` for the GM's own drawings). Set by the **Pictures** choice in the window.
- `"voices"`: the narrator voice for German (`de`) and English (`en`). Set in the voice panel.
- `"books"`: which PDF in the rulebooks folder is which book of which game. Set on the **Rulebooks** page.

Restart the Table after changing settings.

## Good to know

- The GM runs on the Claude login (or the Google or ChatGPT sign-in) of this PC and counts
  against that plan's usage limits. If the limit is reached, the Table says so; continue when
  the limit resets, or switch the GM to another AI under Settings and play on.
- The GM can only read and write inside the saga being played (no other saga, not `rpg tools`, nor the Table's
  data folder), can read its game's pack and the text of the rulebooks chosen for that game, and has no other
  access to the PC.
- The GM's memory of an evening is kept only on the PC where it was played, and Claude keeps it for a limited
  time (about a month). When you resume an older evening and that memory is gone, the Table says so in one line and the GM
  opens with a short recap from the saga's chronicle and the last transcript. Nothing of the saga is lost.
- Only this PC can open the Table; it is not reachable from other devices.

## Uninstalling an installed copy

An installed copy (from the Setup) is removed in Windows' *Apps* settings. It first asks
whether to remove speech and pictures too (No unless you say Yes). Sagas, settings and keys are
always kept.

## For developers

How to build, test and make the Setup, and where everything lives: `rpg tools\docs\DEVELOPING.md`.
What is built and what is still open: `rpg tools\docs\STATUS.md`.
