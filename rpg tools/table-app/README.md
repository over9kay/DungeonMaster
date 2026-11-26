# The Lemuria Table

A window for playing *Barbarians of Lemuria* with Claude as Game Master, for 1 to 6 players at
one screen and one keyboard.

## Start and stop

- **Start:** double-click `Start the Table.cmd` in the `rpg tools` folder. A black window opens
  and, a moment later, your browser shows the Table at http://localhost:4747.
- **Stop:** close the black window. The evening is saved as you play, so nothing is lost.
- If the browser tab is closed by accident, open http://localhost:4747 again; the evening is still there.

## Playing

0. To remove a campaign you no longer want, press **Delete** next to it on the start page and
   confirm. Its folder is moved to `rpg tools\deleted campaigns`, so nothing is lost: to get
   a campaign back, move its folder from there into `BarbariansOfLemuria` again (and remove
   the "(deleted …)" part of its name). To free the space for good, delete it from there.
1. Pick the saga and tick who is at the table tonight. A player without a hero is added by
   name; the GM creates the hero with them.
2. **Start a new evening** begins with a recap. **Resume last evening** continues exactly
   where you stopped, with the chat restored.
3. Each player types into their own box; **Tab** moves to the next box. The **Everyone** box
   above the players is for what the whole table says or does together. **Enter** sends
   everything that has been typed or spoken, from every box, to the GM. **Shift+Enter** makes
   a new line.
4. **Sheet** opens a hero's character sheet. It and the Lifeblood / Hero Point numbers update
   by themselves when the GM changes them.
5. **Stop** interrupts a GM reply (it can take up to ten seconds to react).
6. **Leave table** goes back to the start screen. The evening stays saved.

## Pictures

Ask the GM for a picture in your own words ("paint the room", "show us the monster",
"a picture of Wolf on the roof"). It takes about 15 seconds, then appears in the chat and in
the *Latest picture* panel. Click a picture to see it large. The GM may also paint a big
moment by itself now and then.

- **Where pictures are painted** (the *Pictures* switch in the top bar):
  - *Cloudflare*: the better pictures, heroes stay recognisable, about 12 seconds each,
    limited to the free daily allowance.
  - *This PC*: simpler pictures made on your own graphics card, about 4 seconds each (the
    first one of an evening takes about 20 seconds while it loads), no limit and no filter.
    Heroes are painted from their written looks only, so they look different each time.
  - *Automatic* (the default): Cloudflare, and this PC whenever Cloudflare cannot paint, for
    example when the day's allowance is used up. The chat says so when that happens.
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
- **The key** for Cloudflare is in `rpg tools\table-app\cloudflare.env`. The GM cannot read
  that file. Without it, the Table works as before, just without pictures.

## Maps

Ask the GM for a map ("draw a map of this place", "where is everyone standing?"). Unlike a
picture, a map is drawn by the Table itself from what the GM knows, so rooms, walls and
doors are exactly where the story says they are.

- **What is on it:** rooms and corridors with their names, doors (a padlock dot for locked,
  a dashed outline for a secret door you have found, a dotted line for an open archway),
  things such as stairs, tables and chests, and a round marker for every hero, companion and
  visible enemy. Blue is a hero, green an ally, red a foe, grey anyone else. The list at the
  bottom says who each marker is.
- **Only what you know:** undiscovered rooms and hidden enemies are not shown. The map grows
  as you explore.
- **It changes in place:** when people move or something is discovered, the same map is
  redrawn; it does not fill the chat with copies. The *Map & pictures* panel always shows the
  map that last changed, or the newest picture. Click it to see it large.
- **Not only dungeons:** streets, ships' decks, clearings and beaches work too.
- **Where they are kept:** next to the pictures, in `<campaign>\pictures\<date>\`, as a
  drawing (`.svg`, opens in any browser) and its data (`.json`).
- Maps cost nothing and have no daily limit.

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
  remembered. There are two kinds:
  - *Standard voices* (Karlsson, Thorsten, Alan, Ryan and the others): instant. "Thorsten
    Emotional" comes in several moods, such as whisper or angry.
  - *Natural voice*: sounds far more human, but needs longer to make a sentence than the
    sentence takes to say. The GM starts speaking later and pauses between sentences, and
    the very first sentence takes about a minute while the voice loads. It also uses much of
    the graphics card, so pictures made on this PC may fail while it is in use (Cloudflare
    pictures are not affected). It lets go of the graphics card after ten quiet minutes and
    loads again with the next sentence. If it ever fails, the chat says so and a standard
    voice speaks instead; it is tried again a few minutes later.
- **Interrupting:** holding a talk key pauses the GM; it carries on when you let go.
- The first time you talk, the browser asks for permission to use the microphone. Allow it.
- Use one browser tab for the Table. A second tab would read the GM aloud a second time.

The standard voices are in `rpg tools\table-app\speech\voices`; any other Piper voice put
there (its `.onnx` and `.onnx.json` file, German or English) shows up in the *Voices* menu
after a restart. The natural voice lives in `rpg tools\table-app\voice-natural`. To reinstall the speech software, delete `speech\.venv` and run, in
`rpg tools\table-app\speech`:
`"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" -m venv .venv` and then
`.venv\Scripts\python.exe -m pip install -r requirements.txt`.

## Where things are

| What | Where |
|---|---|
| A campaign's heroes, chronicle and GM notes | its own folder in `BarbariansOfLemuria`, e.g. `The Dreamwine of Urceb` |
| Transcript of each evening | `<campaign>\transcripts\` (one file per evening) |
| Pictures and maps (later) | `<campaign>\pictures\` |
| Saved state of the last evening | `<campaign>\table-state.json` |
| Settings | `rpg tools\table-app\settings.json` |

`gm-notes-SPOILERS.md` in a campaign folder is for the GM only. The Table never shows it.

## Settings (`settings.json`)

- `"model"`: `null` uses the Claude model this PC normally uses. Put a model name in quotes
  to use a smaller, more frugal one.
- `"sendImmediately"`: `false` collects everybody's line and sends the round together.
  `true` sends each player's line the moment they press Enter.

Restart the Table after changing settings.

## Good to know

- The GM runs on the Claude login of this PC and counts against that subscription's usage
  limits. If the limit is reached, the Table says so; continue when the limit resets.
- The GM can only read and write inside the `BarbariansOfLemuria` folder (not `rpg tools`),
  can read its own skill, and has no other access to the PC.
- Only this PC can open the Table; it is not reachable from other devices.

## For developers

`npm test` runs the tests, `npm run build` builds the window, `npm start` builds and runs.
Design and plan are in `rpg tools\docs`.
