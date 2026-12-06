// Gets everything ready that the installer carries but version control does not:
// uv.exe (fetched and checked), an unchanged copy of the GM skill folder (SKILL.md and the games' packs) and
// THIRD-PARTY-NOTICES.txt.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NOTICES_FILE, buildNotices } from "./notices.mjs";
import { packProblems } from "./packCheck.mjs";
import { copySkill } from "./skillCopy.mjs";

const APP = path.resolve(import.meta.dirname, "..");

if (!fs.existsSync(path.join(APP, "tools", "uv.exe"))) {
  execFileSync(process.execPath, [path.join(APP, "scripts", "get-uv.mjs")], { stdio: "inherit" });
}

// The skill folder the players keep in "rpg tools\GMSkill": its SKILL.md and the games' packs, copied byte for byte.
const skill = copySkill(path.resolve(APP, "..", "GMSkill"), path.join(APP, "gm-skill"));
// Every pack must be one the installed Table can use: found here, before the long build, not on the other PC.
const unsound = packProblems(path.join(APP, "gm-skill"));
if (unsound.length) {
  console.error(`The Setup is NOT built: a rules pack has a mistake.\n- ${unsound.join("\n- ")}`);
  process.exit(1);
}
// The licences of everything bundled, written fresh from the packages on disk.
fs.writeFileSync(path.join(APP, NOTICES_FILE), buildNotices(APP));
console.log(`Ready: tools\\uv.exe, gm-skill (${skill.length} files) and ${NOTICES_FILE}`);
