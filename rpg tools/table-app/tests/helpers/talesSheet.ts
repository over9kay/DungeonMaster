// "Tales of the Loop Road": a made-up game that exists only for the tests. Its sheet uses every kind of tracker a
// pack can name (a pool, counters, counted and ticked boxes, slots, tags), both ways of writing boxes, every way of
// writing a rating group, and two lists. The party below has the habits a sheet reader has to live with.
import { sheetSchema, type SheetDef } from "../../shared/sheet.ts";

/** The Loop Road's sheet, as its pack would say it. */
export const TALES_SHEET: SheetDef = sheetSchema.parse({
  trackers: [
    { id: "grit", line: "Grit", kind: "pool", short: "GR", onBox: true },
    { id: "luck", line: "Luck", kind: "counter", short: "LK", onBox: true, bracket: "refresh" },
    { id: "coin", line: "Coin", kind: "counter" },
    { id: "wounds", line: "Wounds", kind: "boxes", mode: "count", short: "W", onBox: true, group: 3, penalty: { name: "Hurt", every: 3 } },
    { id: "strain", line: "Strain", kind: "boxes", mode: "count", penalty: { name: "Hurt", every: 3 } },
    { id: "dread", line: "Dread", kind: "boxes", mode: "ticked", short: "D", onBox: true, values: "position" },
    { id: "deckDamage", line: "Deck Damage", kind: "boxes", mode: "ticked", optional: true },
    { id: "heat", line: "Heat", kind: "counter", gmKept: true },
    { id: "scars", line: "Scars", kind: "slots", mark: "recovering" },
    { id: "truths", line: "Truths", kind: "tags" },
  ],
  ratings: [
    { id: "traits", line: "Traits", show: "plain", split: "words" },
    { id: "skills", line: "Skills", split: "list" },
    { id: "edges", line: "Edges", split: "list", decimals: true },
    { id: "limits", line: "Limits", show: "plain" },
  ],
  lists: ["Gear", "Contacts"],
});

/** The real minus sign (U+2212), as a word processor writes it. Spelled by its number so it cannot be mistaken for a hyphen. */
const MINUS = String.fromCharCode(0x2212);

/**
 * The crew's party.md. Four characters and a companion:
 * - Mirela: everything filled in. A pool and a counted track on one line, tags on two lines (one with labels of its
 *   own), scars with a count and the mark in both orders, coin written with a comma, German and accented keys.
 * - Tobin: three pairs on one line, a track written above its size, the optional deck track, coin as a plain number.
 * - Oksa: no Dread line, no Edges, no Truths, no Contacts; Grit twice; other lines twice.
 * - Quill: still being made, nothing filled in.
 */
export const TALES_PARTY = [
  "# The Loop Road crew",
  "",
  "Dice: everyone rolls their own.",
  "",
  "## Table rules",
  "- Luck comes back at the start of an evening.",
  "- Coin is counted in yen, however old the notes are.",
  "",
  "## Mirela of Saltmarsh (player: Jo)",
  `Traits: Brawn 2 Wits ${MINUS}1 Nerve 1 (2 on the water) Charm 0`,
  "Skills: Boat Handling 3, Fixing Things 2 (engines only), Night-Walking 1; Liar's Dice 1",
  "Edges: Reflex 1.5, Sixth Sense 0.5, Iron Gut 2",
  "Grit: 7/9  Wounds: 4/9",
  "Strain: 3/6",
  "Luck: 3 (refresh 3)",
  "Coin: 12,500¥",
  "Dread: [x][x][ ][ ][ ]",
  "Heat: 2",
  "Scars: Light (2): Split Lip [1] (recovering); Deep (4, body): -; Lasting (6): Bad Knee (Recovering) [2]",
  "Truths: Ferry Pilot Without a Ferry; Owes the Wrong People [1]",
  "Truths: Motto: never pay twice;  Trouble: the lock guild wants her boat",
  "Gear: rope (30 paces, tarred), boat hook, tin lantern",
  "Contacts: Old Henrik; the twins at the lock, both of them",
  "Über Notiz: schuldet dem Wirt drei Runden",
  "Éclat: bright on a good day",
  "",
  "## Tobin of Kettle Hill (player: Ada)",
  "Traits: Brawn 0 Wits 3 Nerve -1 Charm +1",
  "Skills: Deck Running 3, Lock Work 2, Sums 1",
  "Edges: Reflex 2, Cold Read 1.25",
  "Grit: 5/5   Luck: 0 (refresh 2)   Coin: 125000",
  "Wounds: 13/11",
  "Strain: 0/6",
  "Dread: [ ][ ][ ][ ][ ]",
  "Deck Damage: [x] [ ] [X] [ ]  scorched",
  "Heat: 11",
  "Scars: Light (2): -; Deep (4)",
  "Truths: Never Met a Lock He Liked",
  "Gear: deck (third-hand); picks, bent",
  "Contacts: Madame Voss (fence, Lantern Row), Pip",
  "",
  "## Oksa of Ninefold (player: Rui)",
  "Traits: Brawn 3 Wits 0 Nerve 2 Charm -1",
  "Skills: Hauling 2, Brawling 3",
  "Grit: 9/9",
  "Wounds: 0/9  Strain: 5/6",
  "Luck: 1",
  "Coin: 40",
  "Heat: 0",
  "Scars: Light (2): Burnt Hand",
  "Gear: crowbar",
  "Grit: 6/9",
  "She said: I will not go back.",
  "Notes: first note",
  "Notes: second note",
  "",
  "## Quill of Lantern Row (player: Sam)",
  "Traits: Brawn _ Wits _ Nerve _ Charm _",
  "Skills: <skill rank>, <skill rank>",
  "Grit: _/_",
  "Luck: lots",
  "",
  "## Companion: Pepper of the Yard",
  "Grit: 3/4",
  "A dog with one ear. Knows the tunnels.",
  "",
].join("\n");
