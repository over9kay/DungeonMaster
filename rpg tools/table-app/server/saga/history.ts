// Going back in a campaign: after every finished GM turn the campaign's written record is
// copied aside, so the table can later return to that point. The copies live outside the
// campaign folder, in the Table's data folder (%APPDATA%\Lemuria Table\undo-history), where
// the GM never looks; what was undone is written into the campaign folder as undone.md, for
// the players to read later.
import fs from "node:fs";
import path from "node:path";
import type { ChatItem } from "../../shared/protocol.ts";
import { isCastFile } from "../voice/cast.ts";
import { isCampaignFile } from "../systems/campaignFile.ts";

/**
 * Not part of the story's record: the voice cast, the file that says which game the campaign is played with, and
 * damaged files set aside (fight.broken-<time>.json and the like).
 */
const notRecord = (name: string) => isCastFile(name) || isCampaignFile(name) || /\.broken-[^\/]*\.json$/i.test(name);
import { gmRollText } from "./eveningStore.ts";
import { rollsText } from "../table/round.ts";

/** The Table's record of what the players took back; the GM may neither read nor change it (see permissions.ts). */
export const UNDONE_FILE = "undone.md";
const MANIFEST = "record-files.json";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The campaign's written record: the text and data files directly in its folder. Not the Table's
 * own state, not the undo log, and not the cast or campaign.json: the voices the players picked and the game the
 * campaign is played with outlast going back.
 */
function recordFiles(campaignDir: string): string[] {
  let names: fs.Dirent[];
  try {
    names = fs.readdirSync(campaignDir, { withFileTypes: true });
  } catch {
    return [];
  }
  return names
    .filter((f) => f.isFile() && /\.(md|json|txt)$/i.test(f.name) && !/^table-state\b/i.test(f.name) && f.name.toLowerCase() !== UNDONE_FILE && !notRecord(f.name))
    .map((f) => f.name)
    .sort();
}

/** Only plain paths inside the campaign: "pictures/2026-11-26/map.svg", never "..", never absolute. */
function safeRelative(rel: string): boolean {
  return typeof rel === "string" && rel.length > 0 && !path.isAbsolute(rel) && !/^[a-zA-Z]:/.test(rel) && !rel.split(/[\\/]/).some((s) => s === ".." || s === "." || s === "");
}

/**
 * Copies the record as it is now into `target`. `extras` are further files inside the
 * campaign that can change later (the current map's drawing and data).
 */
export function snapshotCampaign(campaignDir: string, target: string, extras: string[] = []): void {
  fs.mkdirSync(target, { recursive: true });
  const record = recordFiles(campaignDir);
  for (const rel of [...record, ...extras.filter(safeRelative)]) {
    const from = path.join(campaignDir, rel);
    if (!fs.existsSync(from)) continue;
    const to = path.join(target, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  }
  fs.writeFileSync(path.join(target, MANIFEST), JSON.stringify({ record, extras: extras.filter(safeRelative) }));
}

/**
 * Puts the record back as it was in `snapshot`. Record files that did not exist then are
 * removed from the campaign (the caller has copied the present state aside first).
 */
export function restoreCampaign(campaignDir: string, snapshot: string): void {
  const manifest = JSON.parse(fs.readFileSync(path.join(snapshot, MANIFEST), "utf8"));
  const record: string[] = Array.isArray(manifest?.record) ? manifest.record.filter((n: unknown) => typeof n === "string" && safeRelative(n) && !/[\\/]/.test(n) && !notRecord(n)) : [];
  const extras: string[] = Array.isArray(manifest?.extras) ? manifest.extras.filter(safeRelative) : [];
  for (const rel of [...record, ...extras]) {
    const from = path.join(snapshot, rel);
    if (!fs.existsSync(from)) continue;
    const to = path.join(campaignDir, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  }
  for (const name of recordFiles(campaignDir)) {
    if (!record.includes(name)) fs.rmSync(path.join(campaignDir, name), { force: true });
  }
}

function itemText(item: ChatItem): string {
  if (item.kind === "players") return item.entries.map((e) => `**${e.label}:** ${[e.text, e.rolls?.length ? rollsText(e.rolls) : ""].filter(Boolean).join(" ")}`).join("\n");
  if (item.kind === "roll") return gmRollText(item.roll);
  if (item.kind === "gm") return `**GM:**\n${item.text}`;
  if (item.kind === "picture") return `![${item.caption.replace(/[\[\]]/g, "")}](${item.url.split("?")[0].replace(/^\//, "").replace(/ /g, "%20")})`;
  return `> ${item.text}`;
}

/** One line that says which message the table went back to. */
function pointText(item: ChatItem | undefined): string {
  if (!item) return "the start of the evening";
  const text =
    item.kind === "gm"
      ? item.text
      : item.kind === "players"
        ? item.entries.map((e) => `${e.label}: ${[e.text, e.rolls?.length ? rollsText(e.rolls) : ""].filter(Boolean).join(" ")}`).join(" / ")
        : item.kind === "picture"
          ? item.caption
          : item.kind === "roll"
            ? gmRollText(item.roll).replace(/^> /, "")
            : item.text;
  // The GM's voice hints (<!-- voice: … -->) are invisible in the story and stay so here.
  const flat = text.replace(/<!--[\s\S]*?(-->|$)/g, " ").replace(/\s+/g, " ").trim();
  return `${item.kind === "gm" ? "the GM's" : item.kind === "players" ? "the players'" : "the"} message "${flat.length > 110 ? flat.slice(0, 109) + "…" : flat}"`;
}

/** Adds one entry to the campaign's undone.md: when, back to where, and everything that was taken back. */
export function logUndone(campaignDir: string, entry: { at: Date; backTo: ChatItem | undefined; kept: number; undone: ChatItem[]; filesAside: string }): void {
  const file = path.join(campaignDir, UNDONE_FILE);
  const d = entry.at;
  const head = fs.existsSync(file)
    ? ""
    : "# What was undone\n\nThe Table adds an entry here every time the players go back to an earlier point of the story.\nEverything below was played and then taken back: it did **not** happen in the saga. The GM does not read this file.\n";
  const block = [
    `\n## ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`,
    "",
    `Went back to ${pointText(entry.backTo)}.`,
    `${entry.undone.length} message${entry.undone.length === 1 ? "" : "s"} undone, ${entry.kept} kept.`,
    `The campaign files as they were just before going back: \`${entry.filesAside}\``,
    "",
    "### Undone",
    "",
    entry.undone.map(itemText).join("\n\n") || "(nothing)",
    "",
  ].join("\n");
  fs.appendFileSync(file, head + block);
}
