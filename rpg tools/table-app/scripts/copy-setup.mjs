// After a checked installer build: puts the new Setup into the project's Installer folder (the one place the
// current Setup lives), removes older Setup versions there, and clears the build leftovers in dist-installer
// (about 800 MB), so "rpg tools" does not grow with every build. Run by "npm run dist" after check-dist.mjs.
import fs from "node:fs";
import path from "node:path";

const APP = path.resolve(import.meta.dirname, "..");
const BUILD = path.join(APP, "dist-installer");
const INSTALLER = path.resolve(APP, "..", "..", "Installer");
const { version } = JSON.parse(fs.readFileSync(path.join(APP, "package.json"), "utf8"));
const name = `The Table Setup ${version}.exe`;

const source = path.join(BUILD, name);
if (!fs.existsSync(source)) throw new Error(`The new Setup is missing: ${source}`);
fs.mkdirSync(INSTALLER, { recursive: true });
const target = path.join(INSTALLER, name);
fs.copyFileSync(source, target);
if (fs.statSync(target).size !== fs.statSync(source).size) throw new Error("The Setup copy in the Installer folder is incomplete.");

// Only the newest Setup is kept, so nobody installs an old one by mistake.
for (const old of fs.readdirSync(INSTALLER)) {
  // Older Setups had the old name, "The Lemuria Table Setup".
  if (old !== name && /^The (Lemuria )?Table Setup .+\.exe$/i.test(old)) fs.rmSync(path.join(INSTALLER, old), { force: true });
}
fs.rmSync(BUILD, { recursive: true, force: true });
console.log(`The current Setup is in ${target}; build leftovers removed.`);
