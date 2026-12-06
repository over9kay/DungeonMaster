// Checks that the Game Master skill was split without losing or doubling anything: every sentence, bullet, table row and
// code line of the single Lemuria skill must be present in exactly one file of the new skill (the core or the Lemuria
// pack), apart from the passages listed in skill-split-exceptions.json, each with its reason and its new wording.
//
//   node scripts/check-skill-split.mjs            checks, and prints what is wrong
//   node scripts/check-skill-split.mjs --notes    also writes rpg tools\docs\skill-split.md for the owner to read
//
// The single skill is read from git (the last commit in which it was the skill), since the core has replaced it in
// rpg tools\GMSkill\SKILL.md. The check stays a test after the switch: a rule of the single skill that a later edit drops
// or doubles is found, and a passage reworded on purpose is added to skill-split-exceptions.json with its reason.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const APP = path.resolve(import.meta.dirname, "..");
const TOOLS = path.resolve(APP, "..");
const SKILL = path.join(TOOLS, "GMSkill");
const OLD_NAME = "name: barbarians-of-lemuria-dungeon-master";
/** The last commit in which the single skill was the skill. */
const OLD_COMMIT = "b4a397b";

/** The single skill's text, or null where git cannot give it (a copy of the code outside its repository). */
export function oldSkill() {
  try {
    return readOld();
  } catch {
    return null;
  }
}

function readOld() {
  const onDisk = fs.readFileSync(path.join(SKILL, "SKILL.md"), "utf8");
  if (onDisk.includes(OLD_NAME)) return onDisk;
  return execFileSync("git", ["show", `${OLD_COMMIT}:rpg tools/GMSkill/SKILL.md`], { cwd: path.resolve(TOOLS, ".."), encoding: "utf8" });
}

/** The new skill's files, by the name they are shown under. The core was SKILL.new.md until it replaced SKILL.md. */
function readNew() {
  const files = new Map();
  const core = fs.existsSync(path.join(SKILL, "SKILL.new.md")) ? "SKILL.new.md" : "SKILL.md";
  files.set("core", fs.readFileSync(path.join(SKILL, core), "utf8"));
  files.set("systems/index.md", fs.readFileSync(path.join(SKILL, "systems", "index.md"), "utf8"));
  const pack = path.join(SKILL, "systems", "bol");
  for (const name of fs.readdirSync(pack).sort()) {
    // table.md is the Table's own text for its notes, not part of the skill that was split.
    if (name.endsWith(".md") && name !== "table.md") files.set(`systems/bol/${name}`, fs.readFileSync(path.join(pack, name), "utf8"));
  }
  return files;
}

const squeeze = (s) => s.replace(/\s+/g, " ").trim();
/** In the core a player's character is a "character"; in the single skill it was a "Hero". */
const general = (s) => s.replace(/Heroes/g, "characters").replace(/Hero/g, "character");

/** Cuts a text into the pieces that are checked: sentences of prose and bullets; whole lines for headings, tables and code. */
export function units(text) {
  const out = [];
  let inCode = false;
  let inFront = false;
  const lines = text.replace(/\r/g, "").split("\n");
  lines.forEach((line, i) => {
    if (i === 0 && line === "---") return void (inFront = true);
    if (inFront) return void (inFront = line !== "---");
    if (/^\s*```/.test(line)) return void (inCode = !inCode);
    // A blank line, or the ruling line under a table's heading: nothing to check.
    if (!line.trim() || /^\s*\|[-|: ]+\|\s*$/.test(line)) return;
    if (inCode || /^\s*\|/.test(line) || /^#+ /.test(line)) return void out.push(squeeze(line));
    const body = line.replace(/^\s*(?:[-*]|\d+\.)\s+/, "");
    for (const sentence of body.split(/(?<=[.!?][*"”)]{0,3})\s+(?=[A-Z*"“`(\[])/)) if (squeeze(sentence)) out.push(squeeze(sentence));
  });
  return out;
}

export function check() {
  return compare(readOld(), readNew(), JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "skill-split-exceptions.json"), "utf8")));
}

/** Compares the single skill's text with the new skill's files (a Map from name to text; "core" is the core). */
export function compare(old, files, exceptions) {
  const squeezed = new Map([...files].map(([name, text]) => [name, squeeze(text)]));
  const byOld = new Map(exceptions.map((e) => [squeeze(e.old), e]));
  const problems = [];
  const used = new Set();

  // A passage is looked for among the new files' own passages, never as a piece of a longer one: "## Magic" is
  // not found in "### Magicians", and a sentence with words added after it is another sentence.
  const counted = new Map([...files].map(([name, text]) => {
    const count = new Map();
    for (const unit of units(text)) count.set(unit, (count.get(unit) ?? 0) + 1);
    return [name, count];
  }));
  /** How often each new file holds this passage (in the core also in its general wording). */
  const timesIn = (unit) =>
    [...counted].map(([name, count]) => [name, (count.get(unit) ?? 0) + (name === "core" && general(unit) !== unit ? (count.get(general(unit)) ?? 0) : 0)]).filter(([, n]) => n > 0);

  const oldUnits = units(old);
  const seen = new Map();
  for (const unit of oldUnits) seen.set(unit, (seen.get(unit) ?? 0) + 1);
  for (const [unit, times] of seen) {
    const exception = byOld.get(unit);
    if (exception) {
      used.add(unit);
      for (const now of exception.now ?? []) {
        if (!squeezed.has(now.file)) problems.push(`The exception for "${unit.slice(0, 60)}…" names a file that is not part of the new skill: ${now.file}`);
        else if (!squeezed.get(now.file).includes(squeeze(now.text))) problems.push(`The exception for "${unit.slice(0, 60)}…" says it now reads "${now.text.slice(0, 60)}…" in ${now.file}, but that is not there.`);
      }
      continue;
    }
    const where = timesIn(unit);
    if (where.length === 0) problems.push(`Lost: "${unit}"`);
    else if (where.length > 1) problems.push(`In more than one file (${where.map(([name]) => name).join(", ")}): "${unit}"`);
    // The same sentence twice in the old skill must be there as often in its new file, and no more often.
    else if (where[0][1] !== times) problems.push(`Was there ${times} times, is there ${where[0][1]} times in ${where[0][0]}: "${unit}"`);
  }
  for (const e of exceptions) if (!used.has(squeeze(e.old))) problems.push(`An exception names a passage that is not in the single skill: "${e.old.slice(0, 80)}…"`);

  // What the new skill says that the single skill did not: for the owner to read.
  const oldAll = new Set(oldUnits.flatMap((u) => [u, general(u)]));
  const rewritten = new Set(exceptions.flatMap((e) => (e.now ?? []).map((n) => squeeze(n.text))));
  const added = [];
  for (const [name, text] of files) {
    for (const unit of units(text)) {
      if (oldAll.has(unit)) continue;
      if ([...rewritten].some((r) => r.includes(unit) || unit.includes(r))) continue;
      added.push({ file: name, text: unit });
    }
  }
  return { problems, exceptions, added, files: [...files.keys()], oldUnits: oldUnits.length };
}

function notes(result) {
  const lines = [
    "# The Game Master skill, split into a core and a Lemuria pack",
    "",
    "This list is made by `table-app\\scripts\\check-skill-split.mjs --notes`. Do not edit it by hand.",
    "",
    `The single skill has ${result.oldUnits} sentences, bullets, table rows and code lines. Every one of them is in exactly one file of the new skill, word for word, except the ${result.exceptions.length} passages below. In the core (the part for every game) \"Hero\" reads \"character\"; nothing else was changed without being listed here.`,
    "",
    "The new files: " + result.files.map((f) => (f === "core" ? "the core (`SKILL.md`)" : `\`${f.replaceAll("/", "\\")}\``)).join(", ") + ".",
    "",
    "## Passages that were split or reworded",
    "",
  ];
  result.exceptions.forEach((e, i) => {
    lines.push(`### ${i + 1}. ${e.why}`, "", "Before:", "", `> ${squeeze(e.old)}`, "");
    if (!(e.now ?? []).length) lines.push("Now: not carried over.", "");
    for (const now of e.now ?? []) lines.push(`Now, in ${now.file === "core" ? "the core" : `\`${now.file.replaceAll("/", "\\")}\``}:`, "", `> ${squeeze(now.text)}`, "");
  });
  lines.push("## Text that is new", "", "Headings, pointers from one file to another, and the few new rules of the core (which game is played, `campaign.json`).", "");
  let file = "";
  for (const a of result.added) {
    if (a.file !== file) lines.push("", `In ${a.file === "core" ? "the core" : `\`${a.file.replaceAll("/", "\\")}\``}:`, "");
    file = a.file;
    lines.push(`- ${a.text}`);
  }
  return lines.join("\n") + "\n";
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const result = check();
  for (const p of result.problems) console.log(p);
  console.log(`${result.oldUnits} passages of the single skill checked, ${result.exceptions.length} listed exceptions, ${result.added.length} new passages, ${result.problems.length} problems.`);
  if (process.argv.includes("--notes")) {
    const target = path.join(TOOLS, "docs", "skill-split.md");
    // The list says that nothing was lost: it is only written when that is so.
    if (result.problems.length) console.log(`Not written: ${target} (put the problems above right first).`);
    else {
      fs.writeFileSync(target, notes(result));
      console.log(`Written: ${target}`);
    }
  }
  process.exitCode = result.problems.length ? 1 : 0;
}
