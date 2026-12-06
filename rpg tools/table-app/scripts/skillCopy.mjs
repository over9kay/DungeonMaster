// Copies the Game Master's skill folder ("rpg tools\GMSkill") into the program, for the installer: its SKILL.md and
// the games' packs in "systems". Byte for byte, never edited here.
import fs from "node:fs";
import path from "node:path";

/** The files of a skill folder that the Table reads, as paths with "/" from that folder. */
export function skillFiles(source) {
  const out = [];
  const walk = (dir, rel) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const r = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), r);
      else if (entry.isFile() && /\.(md|json)$/i.test(entry.name)) out.push(r);
    }
  };
  if (fs.existsSync(path.join(source, "SKILL.md"))) out.push("SKILL.md");
  if (fs.existsSync(path.join(source, "systems"))) walk(path.join(source, "systems"), "systems");
  return out;
}

/**
 * Empties `target` and fills it from `source`. Returns the copied files. Throws, in a plain sentence, when the
 * source is not a whole skill or a copy differs from its source.
 */
export function copySkill(source, target) {
  const files = skillFiles(source);
  if (!files.includes("SKILL.md")) throw new Error(`The GM skill is missing: ${path.join(source, "SKILL.md")}`);
  if (!files.some((f) => /^systems\/[^/]+\/system\.json$/.test(f))) throw new Error(`The GM skill has no rules pack: ${path.join(source, "systems")}`);
  fs.rmSync(target, { recursive: true, force: true });
  for (const rel of files) {
    const to = path.join(target, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(source, rel), to);
    if (!fs.readFileSync(path.join(source, rel)).equals(fs.readFileSync(to))) throw new Error(`The GM skill copy differs from its source: ${rel}`);
  }
  return files;
}
