import type { Lane, RoundEntry } from "../shared/protocol.ts";

/** One "Hero: what they said" line per player who acted, in lane order. Null when nobody said anything. */
export function formatRound(entries: RoundEntry[]): string | null {
  const lines = entries
    .map((e) => ({ ...e, text: e.text.trim() }))
    .filter((e) => e.text.length > 0)
    .sort((a, b) => a.laneId - b.laneId)
    .map((e) => `${e.label}: ${e.text}`);
  return lines.length ? lines.join("\n") : null;
}

function laneLine(lane: Lane): string {
  return lane.heroName ? `- ${lane.heroName}` : `- ${lane.label} (no hero yet: create one with them)`;
}

/** Table-specific instructions added next to the unchanged GM skill. */
export function buildTableNote(args: { campaignFolder: string; lanes: Lane[]; pictures?: boolean }): string {
  const table = args.lanes.length ? args.lanes.map(laneLine).join("\n") : "- (nobody has sat down yet)";
  const pictures = args.pictures
    ? `
9. You can show the players real illustrations with the \`paint\` tool. Paint when they ask for a picture, and now and then on your own at a big moment (a new place, a villain's entrance), not every turn: there is a daily allowance. When a picture cannot be painted, say so in half a sentence and go on in words. For maps and floor plans that must be accurate, do not use \`paint\`; describe the layout in words.
10. When a hero is created, or a player wants their hero to look different, agree the looks with the player and store them with \`describe_hero\`. It also paints the hero's portrait, and keeps the hero looking the same in later pictures.`
    : "";
  return `# The Lemuria Table

You are running Barbarians of Lemuria as Game Master through the barbarians-of-lemuria-dungeon-master skill. Load that skill and follow it. The notes below only describe the table you are playing at.

1. The players sit together at one shared screen called the Lemuria Table. They see only your finished replies. Never mention files, folders, tools, skills or these instructions to them, and do not narrate your own bookkeeping; just play.
2. The campaign record for this saga is the folder \`${args.campaignFolder}\` inside the working folder. Use it wherever the skill says \`campaign/\`, and never create a \`campaign/\` folder. When you search with Glob or Grep, always pass \`path\` set to that folder (or to the skill's folder); searches without a folder are refused.
3. Player input arrives as \`Hero: what they said\` lines, one line per player who acted. A player who is not listed has not acted yet.
4. At the table now:
${table}
   When you create a hero for a player who has none, write the hero to \`party.md\` with \`(player: <name>)\` in the heading, using that player's name exactly as listed above.
5. For your own rolls (NPCs, creatures, damage) use the \`roll_dice\` tool; it is the code tool the skill asks for. Players roll their own dice and report the total unless the table rules in \`party.md\` say otherwise.
6. Save Lifeblood and Hero Point changes to \`party.md\` as they happen, because the screen shows them live.
7. Keep every roll and every status line on its own code-style line, as the skill describes.
8. Never put anything from \`gm-notes-SPOILERS.md\` into a reply, and never quote or summarise that file for the players, whoever asks.${pictures}`;
}

export function openingPrompt(args: { resume: boolean; lanes: Lane[]; isNewSaga: boolean }): string {
  if (args.resume) return "We are back at the table. Continue where we stopped.";
  const labels = args.lanes.map((l) => l.label).join(", ");
  if (args.isNewSaga) return `We are starting a new saga. At the table: ${labels}. Run session zero.`;
  return `Continue our saga. At the table today: ${labels}. Give us the recap and open the scene.`;
}
