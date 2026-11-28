// Gets everything ready that the installer carries but version control does not:
// uv.exe (fetched and checked), an unchanged copy of the GM skill's backup SKILL.md and THIRD-PARTY-NOTICES.txt.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NOTICES_FILE, buildNotices } from "./notices.mjs";

const APP = path.resolve(import.meta.dirname, "..");

if (!fs.existsSync(path.join(APP, "tools", "uv.exe"))) {
  execFileSync(process.execPath, [path.join(APP, "scripts", "get-uv.mjs")], { stdio: "inherit" });
}

// The backup copy the players keep in "rpg tools\GMSkill", copied byte for byte: never edited here.
const source = path.resolve(APP, "..", "GMSkill", "SKILL.md");
if (!fs.existsSync(source)) throw new Error(`The GM skill's backup is missing: ${source}`);
const target = path.join(APP, "gm-skill", "SKILL.md");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.copyFileSync(source, target);
if (!fs.readFileSync(source).equals(fs.readFileSync(target))) throw new Error("The GM skill copy differs from its source.");
// The licences of everything bundled, written fresh from the packages on disk.
fs.writeFileSync(path.join(APP, NOTICES_FILE), buildNotices(APP));
console.log(`Ready: tools\\uv.exe, gm-skill\\SKILL.md and ${NOTICES_FILE}`);
