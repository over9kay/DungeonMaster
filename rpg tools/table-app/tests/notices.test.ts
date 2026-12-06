import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
// @ts-expect-error plain JavaScript build script, without type declarations
import { buildNotices } from "../scripts/notices.mjs";

let app: string;
const put = (rel: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(app, rel)), { recursive: true });
  fs.writeFileSync(path.join(app, rel), text);
};
const pkg = (dir: string, json: object) => put(`${dir}/package.json`, JSON.stringify(json));

/** A small fake app folder: a few packages, a nested one, an optional one for another platform, Codex, Electron. */
beforeEach(() => {
  app = fs.mkdtempSync(path.join(os.tmpdir(), "notices-"));
  pkg("", {
    name: "lemuria-table",
    dependencies: { zeta: "^1.0.0", alpha: "^2.0.0", "@anthropic-ai/claude-agent-sdk": "^0.3.0", "@openai/codex": "1.0.0" },
    devDependencies: { electron: "^45.0.0", vitest: "^5.0.0" },
  });
  put("scripts/get-uv.mjs", 'const VERSION = "0.13.10";\n');

  pkg("node_modules/zeta", { name: "zeta", version: "1.2.3", license: "MIT", dependencies: { shared: "^1.0.0", helper: "^3.0.0" } });
  put("node_modules/zeta/LICENSE", "Zeta licence text");
  // zeta needs an older "shared" than the one at the top, so npm nests it.
  pkg("node_modules/zeta/node_modules/shared", { name: "shared", version: "0.9.0", license: "ISC" });
  put("node_modules/zeta/node_modules/shared/LICENCE.txt", "Old shared licence text");

  pkg("node_modules/alpha", { name: "alpha", version: "2.0.0", license: { type: "BSD-3-Clause" }, dependencies: { shared: "^2.0.0" } });
  put("node_modules/alpha/COPYING", "Alpha copying text");
  pkg("node_modules/shared", { name: "shared", version: "2.1.0", licenses: [{ type: "MIT" }, { type: "Apache-2.0" }] });
  put("node_modules/shared/LICENSE.md", "New shared licence text");
  // No licence file at all.
  pkg("node_modules/helper", { name: "helper", version: "3.0.0", license: "MIT", dependencies: { shared: "^2.0.0" } });

  pkg("node_modules/@anthropic-ai/claude-agent-sdk", {
    name: "@anthropic-ai/claude-agent-sdk",
    version: "0.3.332",
    license: "SEE LICENSE IN README.md",
    optionalDependencies: { "@anthropic-ai/claude-agent-sdk-win32-x64": "0.3.332", "@anthropic-ai/claude-agent-sdk-linux-x64": "0.3.332" },
  });
  pkg("node_modules/@anthropic-ai/claude-agent-sdk-win32-x64", { name: "@anthropic-ai/claude-agent-sdk-win32-x64", version: "0.3.332", license: "SEE LICENSE IN LICENSE.md" });
  put("node_modules/@anthropic-ai/claude-agent-sdk-win32-x64/LICENSE.md", "Anthropic terms text");

  pkg("node_modules/@openai/codex", { name: "@openai/codex", version: "1.0.0", license: "Apache-2.0" });
  put("node_modules/@openai/codex/LICENSE", "Codex licence text");
  pkg("node_modules/vitest", { name: "vitest", version: "5.0.0", license: "MIT" });
  put("node_modules/vitest/LICENSE", "Vitest licence text");

  pkg("node_modules/electron", { name: "electron", version: "45.5.0", license: "MIT" });
  put("node_modules/electron/LICENSE", "Electron licence text");
});

test("starts with a short plain header", () => {
  const text = buildNotices(app);
  expect(text.startsWith("THE TABLE - THIRD-PARTY NOTICES")).toBe(true);
  expect(text).toContain("free");
  expect(text).toContain("own licence");
});

test("lists every shipped package with name, version, licence and its licence file", () => {
  const text = buildNotices(app);
  for (const part of [
    "zeta 1.2.3", "Licence: MIT", "Zeta licence text",
    "shared 0.9.0", "Licence: ISC", "Old shared licence text",
    "shared 2.1.0", "Licence: MIT OR Apache-2.0", "New shared licence text",
    "alpha 2.0.0", "Licence: BSD-3-Clause", "Alpha copying text",
    "helper 3.0.0",
    "@anthropic-ai/claude-agent-sdk 0.3.332",
    "@anthropic-ai/claude-agent-sdk-win32-x64 0.3.332", "Anthropic terms text",
  ]) {
    expect(text, part).toContain(part);
  }
  // A package reached by two others is listed once.
  expect(text.split("shared 2.1.0").length - 1).toBe(1);
});

test("a package without a licence file says so instead of failing", () => {
  const text = buildNotices(app);
  const helper = text.slice(text.indexOf("helper 3.0.0"));
  expect(helper.slice(0, 300)).toContain("No licence file");
});

test("leaves out Codex, development tools and packages for other platforms", () => {
  const text = buildNotices(app);
  expect(text).not.toContain("@openai/codex");
  expect(text).not.toContain("Codex licence text");
  expect(text).not.toContain("vitest");
  expect(text).not.toContain("claude-agent-sdk-linux-x64");
});

test("packages are sorted by name, then version", () => {
  const text = buildNotices(app);
  const order = ["@anthropic-ai/claude-agent-sdk 0.3.332", "@anthropic-ai/claude-agent-sdk-win32-x64 0.3.332", "alpha 2.0.0", "helper 3.0.0", "shared 0.9.0", "shared 2.1.0", "zeta 1.2.3"];
  const at = order.map((o) => text.indexOf(o));
  expect(at.every((i) => i >= 0)).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
});

test("names Electron with its licence and the Chromium credits file", () => {
  const text = buildNotices(app);
  expect(text).toContain("Electron 45.5.0");
  expect(text).toContain("Electron licence text");
  expect(text).toContain("LICENSES.chromium.html");
});

test("names uv with its licence and where to read it", () => {
  const text = buildNotices(app);
  expect(text).toContain("uv 0.13.10");
  expect(text).toContain("MIT OR Apache-2.0");
  expect(text).toContain("https://github.com/astral-sh/uv/blob/main/LICENSE-MIT");
});

test("says claude.exe is under Anthropic's own terms", () => {
  const text = buildNotices(app);
  expect(text).toContain("claude.exe");
  expect(text).toContain("Anthropic's own terms");
});

test("the same folder always gives the same text", () => {
  expect(buildNotices(app)).toBe(buildNotices(app));
});

test("a needed package missing from disk stops the build", () => {
  fs.rmSync(path.join(app, "node_modules", "helper"), { recursive: true });
  expect(() => buildNotices(app)).toThrow(/helper/);
});

test("two copies of the same version in different folders are listed once", () => {
  pkg("node_modules/alpha/node_modules/shared", { name: "shared", version: "2.1.0", license: "MIT" });
  put("node_modules/alpha/node_modules/shared/LICENSE", "Copy");
  const text = buildNotices(app);
  expect(text.split("shared 2.1.0").length - 1).toBe(1);
});

test("peer packages npm installed but the installer does not ship are not listed", () => {
  // The agent SDK names a peer that npm put on disk; electron-builder leaves such peers out.
  const sdk = JSON.parse(fs.readFileSync(path.join(app, "node_modules/@anthropic-ai/claude-agent-sdk/package.json"), "utf8"));
  pkg("node_modules/@anthropic-ai/claude-agent-sdk", { ...sdk, peerDependencies: { "peer-only": "^1.0.0" } });
  pkg("node_modules/peer-only", { name: "peer-only", version: "1.0.0", license: "MIT" });
  put("node_modules/peer-only/LICENSE", "Peer licence text");
  const text = buildNotices(app);
  expect(text).not.toContain("peer-only");
  expect(text).not.toContain("Peer licence text");
});

test("the background sounds' makers are listed when the sounds are there", () => {
  expect(buildNotices(app)).not.toContain("Background sounds");
  put("web/public/ambience/CREDITS.txt", "tavern.ogg  \"Tavern\" by someone\n");
  const text = buildNotices(app);
  expect(text).toContain("Background sounds (Freesound, CC0)");
  expect(text).toContain("Licence: Creative Commons 0 (public domain)");
  expect(text).toContain('tavern.ogg  "Tavern" by someone');
});

test("the PDF reader is listed with the licences of what it carries inside", () => {
  const root = JSON.parse(fs.readFileSync(path.join(app, "package.json"), "utf8"));
  root.dependencies.unpdf = "2.2.3";
  pkg("", root);
  pkg("node_modules/unpdf", { name: "unpdf", version: "2.2.3", license: "MIT" });
  put("node_modules/unpdf/LICENSE", "Unpdf licence text");
  put("node_modules/unpdf/dist/licenses/LICENSE_PDFJS", "PDF.js licence text");
  put("node_modules/unpdf/dist/licenses/LICENSE_OPENJPEG", "OpenJPEG licence text");
  put("node_modules/unpdf/dist/licenses/notes.txt", "not a licence");
  const text = buildNotices(app);
  const part = text.slice(text.indexOf("unpdf 2.2.3"));
  for (const piece of ["Licence: MIT", "PDF.js by Mozilla", "Unpdf licence text", "--- LICENSE_PDFJS ---", "PDF.js licence text", "--- LICENSE_OPENJPEG ---", "OpenJPEG licence text"]) expect(part, piece).toContain(piece);
  expect(text).not.toContain("not a licence");
  // Its own licence first, then what it carries.
  expect(part.indexOf("Unpdf licence text")).toBeLessThan(part.indexOf("PDF.js licence text"));
});

test("a PDF reader that came without the licences of what it carries stops the build", () => {
  const root = JSON.parse(fs.readFileSync(path.join(app, "package.json"), "utf8"));
  root.dependencies.unpdf = "2.2.3";
  pkg("", root);
  pkg("node_modules/unpdf", { name: "unpdf", version: "2.2.3", license: "MIT" });
  put("node_modules/unpdf/LICENSE", "Unpdf licence text");
  expect(() => buildNotices(app)).toThrow(/unpdf.*dist\/licenses/);
});
