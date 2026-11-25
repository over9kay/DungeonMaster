# The Lemuria Table

A window for playing *Barbarians of Lemuria* with Claude as Game Master, for 1 to 6 players at
one screen and one keyboard.

## Start and stop

- **Start:** double-click `Start the Table.cmd` in the `rpg tools` folder. A black window opens
  and, a moment later, your browser shows the Table at http://localhost:4747.
- **Stop:** close the black window. The evening is saved as you play, so nothing is lost.
- If the browser tab is closed by accident, open http://localhost:4747 again; the evening is still there.

## Playing

1. Pick the saga and tick who is at the table tonight. A player without a hero is added by
   name; the GM creates the hero with them.
2. **Start a new evening** begins with a recap. **Resume last evening** continues exactly
   where you stopped, with the chat restored.
3. Each player types into their own box. **Enter** passes the keyboard to the next player,
   and after the last player it lands on **Send to GM**. **Ctrl+Enter** sends from anywhere.
   **Shift+Enter** makes a new line.
4. **Sheet** opens a hero's character sheet. It and the Lifeblood / Hero Point numbers update
   by themselves when the GM changes them.
5. **Stop** interrupts a GM reply (it can take up to ten seconds to react).
6. **Leave table** goes back to the start screen. The evening stays saved.

The *Mic* and *GM voice* buttons and the *Map & pictures* panel are placeholders until
speech, pictures and maps are built.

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
