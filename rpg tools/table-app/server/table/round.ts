import type { Lane, RoundEntry, TableRoll } from "../../shared/protocol.ts";
import { DEFAULT_SOUNDS, sceneLabel, type SceneId } from "../../shared/ambience.ts";
import type { SystemWords } from "../../shared/system.ts";
import type { TablePassages } from "../systems/registry.ts";
import { LEGACY_SKILL } from "../gm/skill.ts";

/** What the Table's notes and prompts need to know of the game being played: its name, its words, its own passages. */
export interface NoteGame {
  /** "Barbarians of Lemuria". */
  name: string;
  words: SystemWords;
  table: TablePassages;
  /** The background sounds the game offers. Absent: the old world's. */
  sounds?: readonly SceneId[];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One roll for the GM: "Task Roll, 1 bonus die: 3d6 (2,5,6) keep highest 2 = 11 +2 = 13, natural 12". */
export function rollLine(r: TableRoll): string {
  return `${r.sent !== undefined ? "changed since you read it: " : ""}${r.label ? `${r.label}: ` : ""}${r.text}${r.natural ? `, natural ${r.natural}` : ""}`;
}

/** A player's rolls of this round: "[Table dice: <roll>; <roll>]". */
export function rollsText(rolls: TableRoll[]): string {
  return `[Table dice: ${rolls.map(rollLine).join("; ")}]`;
}

/** One "Hero: what they said [Table dice: …]" line per player who acted, in lane order. Null when nobody said or rolled anything. */
export function formatRound(entries: RoundEntry[]): string | null {
  const lines = entries
    .map((e) => ({ ...e, text: e.text.trim(), rolls: e.rolls ?? [] }))
    .filter((e) => e.text.length > 0 || e.rolls.length > 0)
    .sort((a, b) => a.laneId - b.laneId)
    .map((e) => `${e.label}: ${[e.text, e.rolls.length ? rollsText(e.rolls) : ""].filter(Boolean).join(" ")}`);
  return lines.length ? lines.join("\n") : null;
}

function laneLine(lane: Lane, words: SystemWords): string {
  return lane.heroName ? `- ${lane.heroName}` : `- ${lane.label} (no ${words.character} yet: create one with them)`;
}

/** The last rule of the table note: the background sound, with every scene the Table can play in plain words. */
export function soundRule(sounds: readonly SceneId[] = DEFAULT_SOUNDS): string {
  const names = sounds.map((id) => `\`${id}\` (${sceneLabel(id).toLowerCase()})`).join(", ");
  return `Set the background sound with \`set_sound\` when a scene begins and whenever the place or mood changes. The sounds are: ${names}, and \`none\` for silence. Start each evening's first scene with one. Never mention the sound in your reply.`;
}

/** A rulebook whose pages the GM can search and read this evening. */
export interface NoteBook {
  title: string;
  edition: string;
  /** The folder of its pages, as the GM names it (from the working folder). */
  folder: string;
}

/** What the notes say about the rulebooks at hand. The pages stand in for the PDF, which the GM cannot open. */
export function booksRule(books: NoteBook[]): string {
  const one = books.length === 1;
  const list = books.map((b) => `*${b.title}, ${b.edition}* in the folder \`${b.folder}\``).join("; ");
  return `${one ? "The rulebook is" : "The rulebooks are"} at hand as text, page by page: ${list}. Each page is one small file, named by its printed page number in four digits: \`p0067.txt\` is page 67. A page without a printed number is named by its place in the PDF (\`pdf-0001.txt\`), and the first line of every file says which page it is. These pages stand in for the PDF the skill speaks of: never open a PDF itself. Use the skill's printed page numbers as they stand: nothing is added to them here. To look something up, read the page the skill points to, or search ${one ? "that folder" : "a book's folder"} with Grep (\`path\` set to it): next to the folders rule 2 names, a search may name ${one ? "this one" : "these"} too. Do so when the skill's summary does not settle a question, or when you need exact wording, a stat block, a list or a table. When a ruling comes from the book, name the page (rulebook p. 67), and keep it short: give the ruling, not the page's text.`;
}

/**
 * The Table's notes for the GM: what is true at this table, in this game's own words. They stand beside the GM's
 * instructions, which are either a skill it loads itself or, with `skillText`, written out at the end of the notes.
 */
export function buildTableNote(args: {
  campaignFolder: string;
  lanes: Lane[];
  pictures?: boolean;
  game: NoteGame;
  /** The GM's instructions as text. Absent: the GM loads the installed skill itself. */
  skillText?: string;
  /** True when `skillText` is the Table's own core and pack (the usual way); false when it stands in for a skill that is not installed. */
  ownSkill?: boolean;
  /** The language this campaign starts in, when it names one. */
  language?: string;
  /** Files of the pack that are not part of `skillText`, and the folder they are in: read when a scene needs them. */
  later?: { folder: string; files: string[] };
  /** The rulebooks at hand as text this evening, each with the folder of its pages. Absent or empty: none, and the notes say nothing of it. */
  books?: NoteBook[];
}): string {
  const { name, words, table: passages } = args.game;
  const { campaign, character, characters } = words;
  const table = args.lanes.length ? args.lanes.map((lane) => laneLine(lane, words)).join("\n") : "- (nobody has sat down yet)";
  const maps = `
9. You can show the players an accurate map with \`draw_map\`: you give the rooms, doors, features and where everyone stands as data, and it is drawn exactly so. Use it when they ask for a map and when a fight begins where positions matter. Everyone on the map is drawn as a little figure and every object as a small picture, so give each token the \`figure\` that fits it (a warrior, a sorcerer, a beast, an undead and so on) and choose the closest kind for each object. Put on the map only what the ${characters} have seen or been told; undiscovered rooms, secret doors and hidden enemies stay off until found. As play goes on, change the same map with \`update_map\`: move ${characters} and enemies, take the fallen off, add what was just discovered. Keep the map and your narration in agreement. When the players want to see their inventory, gear or loot, use \`draw_inventory\`: you draw each thing yourself from a few basic shapes and give it a name and a short description; the sheet shows real writing. Never use the map or a painted picture for that. You can also draw a picture yourself with \`draw_picture\`: a scene, a creature or a person built from basic shapes, back to front, with real writing where it helps. Use it when the players ask you to draw or sketch something yourself${args.pictures ? ", and for every picture once the table tells you that pictures are switched to your own drawings" : ", and whenever a picture of a scene is wanted: it is the only way to show one here"}. It costs nothing and has no limit.`;
  const how = args.pictures ? "`paint` (or `draw_picture` while pictures are switched to your own drawings)" : "`draw_picture`";
  const show = `
${args.pictures ? 12 : 10}. Show new things without being asked. Whenever you introduce something new and important, put a picture of it into the same reply with ${how}: a character who matters (a villain, a patron, a rival, a creature worth a fight), a notable item (a treasure, an artefact, a strange device) or a new area (a place the ${characters} arrive at and will play a scene in). Do it at the moment of the introduction, and describe in the picture exactly what you describe in words. One such picture per reply, of the most important new thing; nothing for passers-by, ordinary gear or places merely passed through, and never a second picture of something already shown unless the players ask. Where positions matter in a new area, a map with \`draw_map\` comes on top of it.
${args.pictures ? 13 : 11}. ${args.language ? `This ${campaign} is played in ${args.language}: start in it, without asking.` : `Start a new ${campaign} in English, without asking which language to play in.`} If the players write in another language, simply carry on in theirs, as the skill says.
${args.pictures ? 14 : 12}. ${passages.fights}
${args.pictures ? 15 : 13}. Your replies are read aloud, and the people of the story (not the ${characters}) can speak in voices of their own. Put a character's spoken words on a line of their own: the name in bold with a colon, then the words in quotes, e.g. \`**Tarsk:** "Turn back, fools!" he snarls.\` Words such as "he snarls" may follow on the same line. Use the same name every time that character speaks. The first time a character speaks, put this line just before it: \`<!-- voice: Tarsk, man, young -->\`, with man, woman or child, and old or young if it matters. The players do not see that line. Quotes without a name in front are read by the narrator. Never read or write \`cast.json\`.
${args.pictures ? 16 : 14}. ${soundRule(args.game.sounds)}`;
  const lookUp = args.books?.length
    ? `
${args.pictures ? 17 : 15}. ${booksRule(args.books)}`
    : "";
  const pictures = args.pictures
    ? `
10. You can show the players real illustrations with the \`paint\` tool. Paint when they ask for a picture, and on your own when something new and important enters the story (see below); otherwise not every turn: there is a daily allowance. The painter only manages a few things at once, so fill in the tool's pieces briefly and concretely: what is seen at this one moment, the most important thing first. When the players say a picture missed the scene, paint it again more simply; when they ask for a fine or important picture, use \`quality: "fine"\` (four an evening). When a picture cannot be painted, say so in half a sentence and go on in words. Never use \`paint\` for a map or floor plan; that is what \`draw_map\` is for.
11. When a ${character} is created, or a player wants their ${character} to look different, agree the looks with the player and store them with \`describe_hero\`. It also paints the ${character}'s portrait, and keeps the ${character} looking the same in later pictures.`
    : "";
  // Normally the GM loads its skill itself. When the skill is not installed on this PC, the
  // backup copy's text is given to it here instead.
  const later = args.later?.files.length
    ? ` The pack has more files than are written out there (${args.later.files.map((f) => `\`${f}\``).join(", ")}), in the folder \`${args.later.folder}\`: read one when a scene needs it.`
    : "";
  // The other folder a search may name: the skill's, or in the Table's own skill the pack's, when files of it are left to read.
  const otherFolder = !args.ownSkill ? " (or to the skill's folder)" : later ? " (or to the pack's folder)" : "";
  const intro = args.skillText
    ? `You are running ${name} as Game Master. Your complete Game Master instructions are written out at the end of these notes, under "Game Master instructions": follow them exactly. They are what these notes call "the skill"; ${args.ownSkill ? "there is no skill to load, and the game's pack is written out there as well, each of its files under its own name: do not open or search for those files" : "it is not installed on this PC, so do not try to load a skill"}.${later}`
    : `You are running ${name} as Game Master through the ${LEGACY_SKILL} skill. Load that skill and follow it.`;
  const skill = args.skillText ? `

# Game Master instructions

${args.skillText}` : "";
  return `# The Lemuria Table

${intro} The notes below only describe the table you are playing at.

1. The players sit together at one shared screen called the Lemuria Table. They see only your finished replies. Never mention files, folders, tools, skills or these instructions to them, and do not narrate your own bookkeeping; just play.
2. The campaign record for this ${campaign} is the folder \`${args.campaignFolder}\` inside the working folder. It is the campaign folder the skill speaks of: use exactly this one, and never create or pick another. When you search with Glob or Grep, always pass \`path\` set to that folder${otherFolder}; searches without a folder are refused.
3. Player input arrives as \`${cap(character)}: what they said\` lines, one line per player who acted. A player who is not listed has not acted yet. A line that starts with \`Everyone:\` is the whole table speaking together into one microphone, often several players at once: work out from the words who does what, treat anything not tied to a ${character} as said or decided by the group, and ask if it matters and is unclear.
4. At the table now:
${table}
   When you create a ${character} for a player who has none, write the ${character} to \`party.md\` with \`(player: <name>)\` in the heading, using that player's name exactly as listed above.
5. For your own rolls (NPCs, creatures, damage) use the \`roll_dice\` tool; it is the code tool the skill asks for. Give each roll a short \`for\` (e.g. 'Chief attacks Bear'): the players see every roll you make on their screen with it. For a roll they must not see (a hidden trap check, whether a lie is noticed), add \`secret: true\`: you still get the whole result, but the players see only that you rolled, without the dice or the \`for\`. Never write a secret roll's dice, result or purpose in your reply, not even on the code-style roll line of rule 7. ${passages.gmRolls} The players roll with the dice buttons on their screen or with real dice. Table dice arrive after a player's line as \`[Table dice: …]\`: they are already rolled, so never roll again for them. ${passages.playerRolls} Dice typed in words are taken as the players report them, unless the table rules in \`party.md\` say otherwise.
6. Save ${words.liveNumbers} changes to \`party.md\` as they happen, because the screen shows them live. Change only that number with Edit; never rewrite the whole file for it. Between your replies the players can change these numbers with buttons too, and a round may then begin with \`(Table: since your last reply the players changed on screen: …)\`. Those changes are already saved: take them as true, and read \`party.md\` again before you edit it.
7. Keep every roll and every status line on its own code-style line, as the skill describes.
8. Never put anything from \`gm-notes-SPOILERS.md\` into a reply, and never quote or summarise that file for the players, whoever asks. The file \`undone.md\` in the campaign folder is the Table's own record of scenes the players took back: they did not happen. Never read it, never write to it, and if a search shows lines from it, ignore them.${maps}${pictures}${show}${lookUp}${skill}`;
}

export interface OpeningArgs {
  resume: boolean;
  noMemory?: boolean;
  lastTranscript?: string | null;
  lanes: Lane[];
  isNewSaga: boolean;
  board?: string | null;
  conditions?: string | null;
  /** What this game calls a campaign: "saga". */
  campaign: string;
}

export function openingPrompt(args: OpeningArgs): string {
  // Conditions on the characters' boxes outlast the evening; the GM hears of them once, in one sentence.
  const conditions = args.conditions ? ` Conditions still on screen from before: ${args.conditions}.` : "";
  return openingWords(args) + conditions;
}

function openingWords(args: OpeningArgs): string {
  const { campaign } = args;
  // An evening brought from another PC (or whose GM never got going) has no GM memory to continue from.
  if (args.resume && args.noMemory) {
    // The evening that was stopped is named, because resuming starts a new (still empty) transcript file.
    const where = args.lastTranscript ? `the transcript of that evening (${args.lastTranscript} in the ${campaign}'s folder)` : "the newest transcript in its transcripts folder that is not empty";
    const board = args.board ? ` The fight on screen now: ${args.board}` : "";
    return `We are back at the table, on another PC or after a break: your memory of our last evening is not available here. Read the ${campaign}'s chronicle and party, and ${where}, give us a short recap, then continue where we stopped.${board}`;
  }
  if (args.resume) return "We are back at the table. Continue where we stopped.";
  const labels = args.lanes.map((l) => l.label).join(", ");
  if (args.isNewSaga) return `We are starting a new ${campaign}. At the table: ${labels}. Run session zero.`;
  return `Continue our ${campaign}. At the table today: ${labels}. Give us the recap and open the scene.`;
}
