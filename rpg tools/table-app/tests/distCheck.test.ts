import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
// @ts-expect-error plain JavaScript build script, without type declarations
import { checkTree } from "../scripts/distCheck.mjs";

let app: string;
const put = (rel: string, text = "x") => {
  fs.mkdirSync(path.dirname(path.join(app, rel)), { recursive: true });
  fs.writeFileSync(path.join(app, rel), text);
};

beforeEach(() => goodBuild());

/** A fresh folder holding what a good build holds. */
function goodBuild() {
  app = fs.mkdtempSync(path.join(os.tmpdir(), "dist-check-"));
  put("package.json", "{}");
  put("build/electron-main.mjs");
  put("build/server.mjs");
  put("dist/index.html");
  put("gm-skill/SKILL.md");
  for (const name of ["system.json", "rules.md", "table.md"]) put(`gm-skill/systems/bol/${name}`);
  put("THIRD-PARTY-NOTICES.txt");
  put("tools/uv.exe");
  put("speech/service.py");
  put("speech/voices/de_DE-karlsson-low.onnx.json");
  put("pictures-local/service.py");
  put("node_modules/@anthropic-ai/claude-agent-sdk-win32-x64/claude.exe");
  put("node_modules/unpdf/dist/index.mjs");
  put("node_modules/some-package/config.json");
  put("node_modules/some-package/index.d.ts");
}

test("a good build passes", () => {
  expect(checkTree(app)).toEqual([]);
});

test("anything private or not meant for the installer is refused", () => {
  for (const bad of [
    "cloudflare.env",
    "azure.env",
    "settings.json",
    "azure-usage.json",
    "config.json",
    "rulebook.pdf",
    "speech/.venv/Scripts/python.exe",
    "speech/voices/de_DE-karlsson-low.onnx",
    "Some Saga/party.md",
    "Some Saga/chronicle.md",
    "Some Saga/gm-notes-SPOILERS.md",
    "Some Saga/table-state.json",
    "server/app.ts",
    "tests/a.test.ts",
    "trials/x.ts",
    ".git/HEAD",
    "node_modules/@openai/codex/bin/codex.js",
    "node_modules/x/secret.pdf",
  ]) {
    // Every case starts from a good build, so only this one added file can be the problem found.
    goodBuild();
    put(bad);
    const problems = checkTree(app);
    expect(problems.length, bad).toBe(1);
    expect(bad.toLowerCase().startsWith(problems[0].replace(/^[^:]+: /, "").toLowerCase()), `${bad} -> ${problems[0]}`).toBe(true);
  }
});

test("a build missing a part the Table needs is refused", () => {
  for (const needed of ["tools/uv.exe", "THIRD-PARTY-NOTICES.txt", "gm-skill/SKILL.md", "gm-skill/systems/bol/system.json", "gm-skill/systems/bol/table.md", "build/electron-main.mjs", "dist/index.html", "node_modules/@anthropic-ai/claude-agent-sdk-win32-x64/claude.exe", "node_modules/unpdf/dist/index.mjs"]) {
    const file = path.join(app, needed);
    fs.renameSync(file, `${file}.away`);
    expect(checkTree(app).join(" "), needed).toContain(needed);
    fs.renameSync(`${file}.away`, file);
  }
});

test("a build whose rules pack the Table would refuse is refused too", async () => {
  // @ts-expect-error plain JavaScript build script, without type declarations
  const { packProblems } = await import("../scripts/packCheck.mjs");
  const skill = fs.mkdtempSync(path.join(os.tmpdir(), "dist-packs-"));
  const bol = path.join(skill, "systems", "bol");
  fs.cpSync(path.resolve(import.meta.dirname, "..", "..", "GMSkill", "systems"), path.join(skill, "systems"), { recursive: true });
  expect(packProblems(skill)).toEqual([]);
  // A file the pack names is gone: the three files checked by name are all still there.
  fs.renameSync(path.join(bol, "world.md"), path.join(bol, "the-world.md"));
  expect(packProblems(skill)).toEqual(['The rules pack "bol" cannot be used: its file world.md is missing.']);
  fs.renameSync(path.join(bol, "the-world.md"), path.join(bol, "world.md"));
  // A system.json the Table cannot read.
  const good = fs.readFileSync(path.join(bol, "system.json"), "utf8");
  fs.writeFileSync(path.join(bol, "system.json"), good.replace('"format"', '"magic": "d100", "format"'));
  expect(packProblems(skill)[0]).toMatch(/an entry this Table does not know \(magic\)/);
  fs.writeFileSync(path.join(bol, "system.json"), good);
  // A second pack with a mistake stops the build as well; the Lemuria pack missing altogether does too.
  fs.mkdirSync(path.join(skill, "systems", "tales"));
  expect(packProblems(skill)).toEqual(['The rules pack "tales" cannot be used: it has no system.json.']);
  fs.rmSync(path.join(skill, "systems"), { recursive: true });
  expect(packProblems(skill)).toEqual(['The rules pack "bol" is missing.']);
});
