# The Lemuria Table

A window for playing *Barbarians of Lemuria* with Claude as Game Master, for 1 to 6 players at
one screen and one keyboard.

## Start and stop

**In its own window (new):** double-click `The Lemuria Table` (the shortcut) in the `rpg tools`
folder. The Table opens in a window of its own, with no black window. **Quit**, or closing the
window, saves the evening and stops everything. Starting it again while it is open just brings
the window to the front. What the Table writes to the black window goes to
`%APPDATA%\Lemuria Table\logs\table.log` instead. The window keeps its own layout, zoom and
microphone/voice choices, separate from the browser's. Only one Table runs at a time: in the
window or in the browser, not both.

**In the browser (as before):**

- **Start:** double-click `Start the Table.cmd` in the `rpg tools` folder. A black window opens
  and, a moment later, your browser shows the Table at http://localhost:4747.
- **Quit:** press **Quit** at the top right of the start page and confirm. The Table stops,
  the black window closes and the browser tab closes itself (in a browser that does not
  allow a page to close its own tab, it shows "The Table is closed" and you close it).
- **Stop:** or simply close the black window. The evening is saved as you play, so nothing is lost.
- If the browser tab is closed by accident, open http://localhost:4747 again; the evening is still there.

## Playing

0. To remove a campaign you no longer want, press **Delete** next to it on the start page and
   confirm. Its folder is moved to `deleted campaigns` in the Table's data folder (`%APPDATA%\Lemuria Table`), so nothing is lost: to get
   a campaign back, move its folder from there into `BarbariansOfLemuria` again (and remove
   the "(deleted …)" part of its name). To free the space for good, delete it from there.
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
4. **Sheet** opens a hero's character sheet. It and the Lifeblood / Hero Point numbers update
   by themselves when the GM changes them.
   After sending, the keyboard leaves the text box by itself (as after **Esc**), so the
   talk keys work at once.
5. **Stop** interrupts a GM reply (it can take up to ten seconds to react).
6. **Leave table** goes back to the start screen. The evening stays saved.
7. **GM** (top bar) chooses which Claude model plays the Game Master: Fable, Opus, Sonnet,
   Haiku and the others your Claude login offers. You can change it at any time while
   playing; the change counts from the GM's next reply and the story carries on unbroken.
   *Usual* is the model this PC normally uses (the menu names it after the GM's first
   reply). Bigger models tell richer stories but use up the subscription's allowance
   faster; smaller ones are quicker and more frugal. The choice is remembered.
8. **The bar at the top** (Mic, GM voice, Voices, Pictures, GM) is the same on the start
   page and at the table, so everything can be set before the evening begins.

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

## The GM skill and its backup

The GM plays by the skill `barbarians-of-lemuria-dungeon-master`, installed for Claude on
this PC (`C:\Users\<you>\.claude\skills\`). At the start of every evening the Table looks
for it:

- **Installed:** the GM uses it, as always.
- **Not installed** (a new PC, or it was removed): the Table takes the backup copy in
  `rpg tools\GMSkill\SKILL.md` and hands its instructions to the GM directly. The chat
  says so in one line at the start of the evening. Play is the same.
- **Neither found:** the evening still starts, with a red warning that the GM plays
  without its rules.

The backup is only read, never changed. When the skill is improved, copy the new
`SKILL.md` into `rpg tools\GMSkill` yourself to keep the backup current.

## Accounts & keys

**Accounts & keys**, at the top right of the start page, shows every sign-in and key the
Table uses and whether each one works right now:

- **Claude** (the Game Master) and **ChatGPT** (the best pictures) run on the sign-ins of
  this PC. The page shows whether they are signed in and on which Claude plan, and has a
  button to each one's own settings page, where the subscription is managed. No developer
  key is used for either; if the page ever finds one (which would be billed per use), it
  says so.
- **Cloudflare** (quick pictures) and **Microsoft Azure** (natural narrator voices) need a
  key. Type it in and press **Store key**: it is checked first and stored only if the
  service accepts it, so a mistyped key never replaces one that works. It is used from
  then on, no restart needed. **Remove key** takes it off this PC again. A stored key is never shown
  again, in the window or anywhere else; the page only says whether it works. (The keys
  live in `cloudflare.env` and `azure.env` in `%APPDATA%\Lemuria Table`.) For Azure the page also shows how
  much of the month's free allowance is used.
- **This PC**: whether the picture maker and speech are installed. They need no account.

**Check again** asks all of them afresh. Nothing on this page costs anything.

## Pictures

**The GM shows new things by itself.** When an important character, a notable item or a
new area enters the story, the GM puts a picture of it into the same reply without being
asked (one per reply, with whatever the *Pictures* switch is set to), and a map on top
where positions matter. You can still ask for any picture yourself.

Ask the GM for a picture in your own words ("paint the room", "show us the monster",
"a picture of Wolf on the roof"). It takes about 15 seconds, then appears in the chat and in
the *Latest picture* panel. Click a picture to see it large. The GM may also paint a big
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
    portraits are still painted by the quick painters. Needs the Codex app signed in with
    your ChatGPT account on this PC.
  - *This PC*: simpler pictures made on your own graphics card, about 4 seconds each (the
    first one of an evening takes about 20 seconds while it loads), no limit and no filter.
    Heroes are painted from their written looks only, so they look different each time.
  - *Automatic* (the default): Cloudflare for ordinary pictures and ChatGPT for the fine
    ones, and this PC whenever Cloudflare cannot paint, for example when the day's
    allowance is used up. The chat says so when that happens.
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
- **The local picture maker** lives in `rpg tools\table-app\pictures-local` (model:
  SDXL-Turbo, about 7 GB, kept in Windows' Hugging Face cache). It starts only when a local
  picture is first wanted and uses the graphics card only while painting. To reinstall it,
  follow the two lines at the top of `pictures-local\requirements.txt`.
- **The key** for Cloudflare is in `%APPDATA%\Lemuria Table\cloudflare.env`. The GM cannot read
  that file. Without it, the Table works as before, just without pictures.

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
- **Voices** (top bar): choose the narrator for German and for English, each from all the
  voices that were tried. Pick one in the menu and press **Listen** to hear it; it only
  becomes the narrator when you press **Use** (the voice in use has a ✓). The choice is
  remembered. "Thorsten Emotional" comes in several moods, such as whisper or angry.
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
  5. Open `%APPDATA%\Lemuria Table\azure.env` with Notepad, put the key after
     `AZURE_SPEECH_KEY=` and the region after `AZURE_SPEECH_REGION=`, save, and restart
     the Table. Do not share the key or paste it anywhere else.
- The GM cannot read `azure.env`.

The voices on this PC are in `rpg tools\table-app\speech\voices`; any other Piper voice put
there (its `.onnx` and `.onnx.json` file, German or English) shows up in the *Voices* menu
after a restart. To reinstall the speech software, delete `speech\.venv` and run, in
`rpg tools\table-app\speech`:
`"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" -m venv .venv` and then
`.venv\Scripts\python.exe -m pip install -r requirements.txt`.

## Where things are

| What | Where |
|---|---|
| A campaign's heroes, chronicle and GM notes | its own folder in the campaigns folder (on this PC `BarbariansOfLemuria`), e.g. `The Dreamwine of Urceb` |
| Transcript of each evening | `<campaign>\transcripts\` (one file per evening) |
| Pictures, maps and drawings | `<campaign>\pictures\` |
| Saved state of the last evening | `<campaign>\table-state.json` |
| Settings, keys, Azure usage | `%APPDATA%\Lemuria Table`: `settings.json`, `cloudflare.env`, `azure.env`, `azure-usage.json` |
| Which folder holds the campaigns | `%APPDATA%\Lemuria Table\config.json` (`campaignsFolder`) |
| Copies for going back, deleted campaigns | `%APPDATA%\Lemuria Table\undo-history`, `%APPDATA%\Lemuria Table\deleted campaigns` |

`gm-notes-SPOILERS.md` in a campaign folder is for the GM only. The Table never shows it.

## Settings (`settings.json` in `%APPDATA%\Lemuria Table`)

- `"model"`: the GM's model. It is set by the **GM** menu in the window; `null` means the
  model this PC normally uses.
- `"sendImmediately"`: `false` collects everybody's line and sends the round together.
  `true` sends each player's line the moment they press Enter.
- `"pictures"`: where pictures come from (`auto`, `cloudflare`, `cloudflareFine`, `local`,
  `chatgpt`, or `claude` for the GM's own drawings). Set by the **Pictures** choice in the window.
- `"voices"`: the narrator voice for German (`de`) and English (`en`). Set in the voice panel.

Restart the Table after changing settings.

## Good to know

- The GM runs on the Claude login of this PC and counts against that subscription's usage
  limits. If the limit is reached, the Table says so; continue when the limit resets.
- The GM can only read and write inside the campaigns folder (not `rpg tools`, nor the Table's data folder),
  can read its own skill, and has no other access to the PC.
- Only this PC can open the Table; it is not reachable from other devices.

## For developers

`npm test` runs the tests, `npm run typecheck` checks the types, `npm run build` builds the page
and bundles the server and the window program into `build\`, `npm start` builds and runs in the
browser, `npm run app` builds and opens the window. The shortcut runs what is in `build\`, so run
`npm run build` after changing the code.
Folders can be overridden with the environment variables `LEMURIA_DATA` (the data folder) and
`LEMURIA_CAMPAIGNS` (the campaigns folder); see `server/paths.ts`.
Design and plan are in `rpg tools\docs`.
