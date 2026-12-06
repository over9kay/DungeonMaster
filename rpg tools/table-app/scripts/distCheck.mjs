// What may and must be in the installed Table. Used by check-dist.mjs after every build.
import fs from "node:fs";
import path from "node:path";

/** Parts the Table cannot work without. */
export const REQUIRED = [
  "package.json",
  "build/electron-main.mjs",
  "build/server.mjs",
  "dist/index.html",
  "gm-skill/SKILL.md",
  // The pack every campaign from before the packs is played with.
  "gm-skill/systems/bol/system.json",
  "gm-skill/systems/bol/rules.md",
  "gm-skill/systems/bol/table.md",
  "THIRD-PARTY-NOTICES.txt",
  "tools/uv.exe",
  "speech/service.py",
  "pictures-local/service.py",
  "node_modules/@anthropic-ai/claude-agent-sdk-win32-x64/claude.exe",
  // Reads the rulebook PDFs for the Rulebooks page.
  "node_modules/unpdf/dist/index.mjs",
];

/** Never in the installer, anywhere: keys, campaign files, the rulebook, Python environments, voices, sign-ins. */
const NEVER_NAMES = new Set(["party.md", "chronicle.md", "gm-notes-spoilers.md", "table-state.json", "undone.md", ".venv", ".git", "quit.flag"]);
const NEVER_EXT = [".env", ".pdf", ".onnx"];
/** Never outside node_modules (packages may have files of these names of their own). */
const OWN_NEVER_NAMES = new Set(["settings.json", "azure-usage.json", "config.json", "tests", "trials", "transcripts"]);

/** Returns every problem found in the app folder of a build; empty when it is fine to ship. */
export function checkTree(app) {
  const problems = [];
  for (const need of REQUIRED) {
    if (!fs.existsSync(path.join(app, need))) problems.push(`missing: ${need}`);
  }
  const walk = (dir, rel) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${entry.name}` : entry.name;
      const name = entry.name.toLowerCase();
      const inModules = r.startsWith("node_modules/");
      if (NEVER_NAMES.has(name) || NEVER_EXT.some((e) => name.endsWith(e))) problems.push(`must not ship: ${r}`);
      else if (!inModules && OWN_NEVER_NAMES.has(name)) problems.push(`must not ship: ${r}`);
      else if (!inModules && entry.isFile() && /\.tsx?$/.test(name) && !name.endsWith(".d.ts")) problems.push(`source file: ${r}`);
      else if (r === "node_modules/@openai") problems.push(`must not ship (Codex is a later add-on): ${r}`);
      else if (entry.isDirectory()) walk(path.join(dir, entry.name), r);
    }
  };
  walk(app, "");
  return problems;
}
