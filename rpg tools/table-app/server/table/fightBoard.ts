// The fight on the players' screen (fight.json in the campaign folder): the opponents and what is counted on them,
// the order of action, whose turn it is, and the short notes ("tags": conditions, aspects) on fighters, zones and
// the scene, with the scene's counters. What all of these are called and which there are comes from the game's
// pack (shared\scene.ts). The GM changes the board with start_fight / update_fight / end_fight, the players with
// clicks. The heroes' own numbers are not here: they stay in party.md.
//
// The parts are in fightBoard\: board.ts (the file and what the players may see), words.ts, tags.ts (finding
// fighters, the short notes), turns.ts (the order of action), gm.ts (the GM's tools), click.ts (the players' clicks)
// and describe.ts (what the GM is told). Everything else imports from here.
export { FIGHT_FILE, type GmFightCall, noFight, emptyBoard, loadBoard, saveBoard, withoutFight, hasAnything, forPlayers } from "./fightBoard/board.ts";
export { type PartyWords, HERO_WORDS } from "./fightBoard/words.ts";
export { applyGmFight } from "./fightBoard/gm.ts";
export { applyClick } from "./fightBoard/click.ts";
export { describeStaying, describeBoard } from "./fightBoard/describe.ts";
