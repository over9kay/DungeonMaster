// Writes THIRD-PARTY-NOTICES.txt: the licences of everything the installer carries that others made.
// Run by prepare-dist.mjs before every installer build, so the list always matches the packages on disk.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const NOTICES_FILE = "THIRD-PARTY-NOTICES.txt";

/** Packages that are in package.json but not in the installer (Codex is a later add-on). */
const LEFT_OUT = new Set(["@openai/codex"]);
const CLAUDE_EXE_PACKAGE = "@anthropic-ai/claude-agent-sdk-win32-x64";
const LICENCE_FILE = /^(licen[cs]e|copying)([._-].*)?$/i;
/** Packages that carry other people's work inside them, with its licences in a folder of their own. */
const CARRIED = {
  unpdf: {
    folder: "dist/licenses",
    lines: [
      "unpdf reads the text of a rulebook PDF on this PC, for the Rulebooks page. It carries PDF.js by Mozilla",
      "(Apache-2.0) and, inside that, the OpenJPEG and JBIG2 decoders; their licences follow its own.",
    ],
  },
};
const RULE = "=".repeat(78);
const THIN = "-".repeat(78);

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

/** Finds a package the way Node does: in the asking package's own node_modules first, then further up. */
function resolve(fromDir, name, appDir) {
  let dir = fromDir;
  for (;;) {
    const candidate = path.join(dir, "node_modules", ...name.split("/"));
    if (fs.existsSync(path.join(candidate, "package.json"))) return candidate;
    if (path.relative(appDir, dir) === "") return null;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

/** The licence as package.json states it, in one line. Old packages use an object or a "licenses" list. */
function licenceOf(json) {
  const one = (l) => (typeof l === "string" ? l : l && typeof l.type === "string" ? l.type : null);
  if (json.license) return one(json.license) ?? "not stated";
  if (Array.isArray(json.licenses)) {
    const all = json.licenses.map(one).filter(Boolean);
    if (all.length) return all.join(" OR ");
  }
  return "not stated";
}

/** The full text of every licence file in a folder, in name order; nothing where the folder does not exist. */
function licenceTexts(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && LICENCE_FILE.test(e.name))
    .map((e) => e.name)
    .sort()
    .map((name) => ({ name, text: fs.readFileSync(path.join(dir, name), "utf8").trim() }));
}

/**
 * Every package electron-builder ships: the "dependencies" of the app's package.json (without Codex) and,
 * from there, each package's dependencies, optional dependencies and peer dependencies that are on disk.
 * A plain dependency that is missing stops the build: the notices would be incomplete.
 */
function shippedPackages(appDir) {
  const root = readJson(path.join(appDir, "package.json"));
  const seen = new Map(); // real folder -> package
  const visit = (fromDir, deps, mustExist, from) => {
    for (const name of Object.keys(deps ?? {})) {
      if (LEFT_OUT.has(name)) continue;
      const dir = resolve(fromDir, name, appDir);
      if (!dir) {
        if (mustExist) throw new Error(`Cannot write the licence notices: the package "${name}" (needed by ${from}) is not in node_modules.`);
        continue;
      }
      const real = fs.realpathSync(dir);
      if (seen.has(real)) continue;
      const json = readJson(path.join(dir, "package.json"));
      seen.set(real, { name: json.name ?? name, version: json.version ?? "unknown", licence: licenceOf(json), dir });
      walk(dir, json);
    }
  };
  const walk = (dir, json) => {
    const from = json.name ?? dir;
    visit(dir, json.dependencies, true, from);
    visit(dir, json.optionalDependencies, false, from);
    // Peer dependencies are not followed: npm installs them, but electron-builder does not ship them.
  };
  walk(appDir, { name: "the Table", dependencies: root.dependencies });
  const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const sorted = [...seen.values()].sort((a, b) => byText(a.name, b.name) || byText(a.version, b.version) || byText(a.dir, b.dir));
  // npm may keep several copies of the same version in different folders: list each version once.
  return sorted.filter((p, i) => i === 0 || p.name !== sorted[i - 1].name || p.version !== sorted[i - 1].version);
}

/** The uv version that get-uv.mjs pins (read as text: running that script would download uv). */
function uvVersion(appDir) {
  try {
    const m = /const VERSION = "([^"]+)"/.exec(fs.readFileSync(path.join(appDir, "scripts", "get-uv.mjs"), "utf8"));
    return m ? m[1] : "unknown";
  } catch {
    return "unknown";
  }
}

function section(title, lines, texts) {
  const out = [RULE, title, RULE, ...lines];
  if (texts.length === 0) out.push("", "No licence file is included in this package; see the licence named above.");
  for (const t of texts) out.push("", `--- ${t.name} ---`, "", t.text);
  out.push("");
  return out.join("\n");
}

/** The whole notices text for the app folder (the folder holding package.json and node_modules). */
export function buildNotices(appDir) {
  const parts = [];
  parts.push(
    [
      "THE TABLE - THIRD-PARTY NOTICES",
      "",
      "The Table lets a group play tabletop roleplaying games (Barbarians of Lemuria, Fate Core, Shadowrun)",
      "at one shared screen, with Claude as the Game Master. The Table is free.",
      "",
      "The Table includes parts made by other people and companies.",
      "Each part is included under its own licence, listed below with its full text where the part",
      "brings one. Those licences apply to those parts only.",
      "",
      "Speech models, voices and picture models are not in the installer: each person downloads them from",
      "their original source, and the Table shows each one's licence before the download.",
      "",
    ].join("\n"),
  );

  const electronDir = path.join(appDir, "node_modules", "electron");
  const electronJson = readJson(path.join(electronDir, "package.json"));
  parts.push(
    section(
      `Electron ${electronJson.version ?? "unknown"}`,
      [
        `Licence: ${licenceOf(electronJson)}`,
        "Electron is the window the Table runs in. Electron contains Chromium and other parts; their",
        "licences are in the file LICENSES.chromium.html in the Table's install folder, next to the",
        "Table's program file.",
      ],
      licenceTexts(electronDir),
    ),
  );

  parts.push(
    section(
      `uv ${uvVersion(appDir)} (tools\\uv.exe)`,
      [
        "Licence: MIT OR Apache-2.0",
        "uv by Astral installs the speech and picture helpers on this PC. Licence texts:",
        "https://github.com/astral-sh/uv/blob/main/LICENSE-MIT",
        "https://github.com/astral-sh/uv/blob/main/LICENSE-APACHE",
      ],
      [{ name: "note", text: "uv's licence files are not part of its download; read them at the links above." }],
    ),
  );

  // The background sounds: public domain, but their makers are named all the same.
  const credits = path.join(appDir, "web", "public", "ambience", "CREDITS.txt");
  if (fs.existsSync(credits)) {
    parts.push(
      section(
        "Background sounds (Freesound, CC0)",
        ["Licence: Creative Commons 0 (public domain), https://creativecommons.org/publicdomain/zero/1.0/"],
        [{ name: "CREDITS.txt", text: fs.readFileSync(credits, "utf8").trim() }],
      ),
    );
  }

  for (const p of shippedPackages(appDir)) {
    const lines = [`Licence: ${p.licence}`];
    if (p.name === CLAUDE_EXE_PACKAGE) {
      lines.push("This package is claude.exe, the Claude program the Game Master runs on. It is not open source:", "it is under Anthropic's own terms, quoted below as they are.");
    }
    const carried = Object.hasOwn(CARRIED, p.name) ? CARRIED[p.name] : null;
    const inside = carried ? licenceTexts(path.join(p.dir, carried.folder)) : [];
    // The carried work must come with its licences: a package that moved them stops the build.
    if (carried && inside.length === 0) throw new Error(`Cannot write the licence notices: the package "${p.name}" has no licence files in ${carried.folder}.`);
    if (carried) lines.push(...carried.lines);
    parts.push(section(`${p.name} ${p.version}`, lines, [...licenceTexts(p.dir), ...inside]));
  }

  // Windows line endings, so the file reads well in any Windows editor.
  return parts.join("\n").replace(/\r?\n/g, "\r\n");
}

// Run directly: write the file into the app folder.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const appDir = path.resolve(import.meta.dirname, "..");
  fs.writeFileSync(path.join(appDir, NOTICES_FILE), buildNotices(appDir));
  console.log(`Ready: ${NOTICES_FILE}`);
}
