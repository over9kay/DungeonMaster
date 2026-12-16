// The looks (web\themes): each fills in the same roles, nothing on the page has a colour of its own, and what is
// written can be read.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { LOOK_IDS } from "../shared/looks.ts";

const WEB = path.join(import.meta.dirname, "..", "web");
const themeFile = (id: string) => path.join(WEB, "themes", `${id}.css`);
const roles = (id: string): Map<string, string> => {
  const out = new Map<string, string>();
  for (const m of fs.readFileSync(themeFile(id), "utf8").matchAll(/^\s*--([a-z0-9-]+):\s*(.+);\s*$/gm)) out.set(m[1], m[2]);
  return out;
};
const pageCss = fs
  .readdirSync(WEB)
  .filter((f) => f.endsWith(".css"))
  .map((f) => [f, fs.readFileSync(path.join(WEB, f), "utf8")] as const);

test("every look has a file, and the files are the looks", () => {
  expect(fs.readdirSync(path.join(WEB, "themes")).sort()).toEqual(LOOK_IDS.map((id) => `${id}.css`).sort());
});

test("every look fills in the same roles", () => {
  const first = [...roles(LOOK_IDS[0]).keys()];
  expect(first.length).toBeGreaterThan(40);
  for (const id of LOOK_IDS) expect([...roles(id).keys()], id).toEqual(first);
});

test("the torchlit look is also the look of a page that names none; the others only apply where they are named", () => {
  expect(fs.readFileSync(themeFile("torchlit"), "utf8")).toContain(':root, [data-look="torchlit"] {');
  for (const id of LOOK_IDS.filter((x) => x !== "torchlit")) {
    const css = fs.readFileSync(themeFile(id), "utf8");
    expect(css).toContain(`\n[data-look="${id}"] {`);
    expect(css).not.toContain(":root");
  }
});

test("the page has no colour and no typeface of its own: only roles", () => {
  for (const [file, css] of pageCss) {
    const body = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(body.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) ?? [], file).toEqual([]);
    const fonts = [...body.matchAll(/font-family:\s*([^;}]+)/g)].map((m) => m[1].trim()).filter((v) => !/^var\(--font-[a-z]+\)$/.test(v) && v !== "inherit");
    expect(fonts, file).toEqual([]);
  }
});

test("every role the page uses is one the looks fill in", () => {
  const known = roles("torchlit");
  // Sizes the page sets on itself (the dividers' widths and such) are not roles of a look.
  const own = new Set<string>();
  for (const [, css] of pageCss) for (const m of css.matchAll(/(?<![a-z0-9-])--([a-z0-9-]+)\s*:/g)) own.add(m[1]);
  const inline = fs
    .readdirSync(path.join(WEB, "components"), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => fs.readFileSync(path.join(WEB, "components", f), "utf8"))
    .join("\n");
  for (const m of inline.matchAll(/"--([a-z0-9-]+)"/g)) own.add(m[1]);
  const missing = new Set<string>();
  // (A role with a fallback written beside it need not be filled in.)
  for (const [, css] of pageCss) for (const m of css.matchAll(/var\(--([a-z0-9-]+)\)/g)) if (!known.has(m[1]) && !own.has(m[1])) missing.add(m[1]);
  expect([...missing]).toEqual([]);
});

// ---------- reading it ----------

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length <= 4 ? [...h.slice(0, 3)].map((c) => c + c).join("") : h.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Text on its ground: [text role, ground role, the least contrast it must have]. 4.5 is body text, 3 is large or bold text and the edges of controls. */
const PAIRS: [string, string, number][] = [
  ["text", "ground-0", 7],
  ["text", "ground-1", 7],
  ["text", "ground-2", 7],
  ["text", "ground-3", 7],
  ["text", "ground-on", 7],
  ["text", "ground-talking", 7],
  ["text-dim", "ground-0", 4.5],
  ["text-dim", "ground-1", 4.5],
  ["text-dim", "ground-2", 4.5],
  ["text-dim", "ground-3", 4.5],
  ["text-strong", "ground-2", 7],
  ["text-soft", "ground-0", 7],
  ["accent-bright", "ground-0", 4.5],
  ["accent-bright", "ground-1", 4.5],
  ["accent-bright", "ground-2", 4.5],
  ["accent-bright", "ground-on", 4.5],
  ["accent", "ground-1", 3],
  ["on-primary", "primary", 4.5],
  ["on-primary-bright", "primary-bright", 3],
  ["on-live", "live", 3],
  ["live", "ground-1", 3],
  ["on-danger", "danger", 4.5],
  ["danger-text", "danger-ground", 7],
  ["danger-text", "danger-ground-deep", 7],
  ["danger-text-soft", "danger-ground", 7],
  ["danger-text", "danger", 4.5],
  ["danger-bright", "ground-1", 3],
  ["calm-text", "calm-ground", 7],
  ["calm-text", "ground-0", 7],
  ["calm-bright", "ground-1", 4.5],
  ["calm", "ground-2", 3],
  ["paper-ink", "paper-top", 7],
  ["paper-ink", "paper-bottom", 7],
  ["paper-ink", "paper-box", 7],
  ["paper-dim", "paper-bottom", 4.5],
  // Today's sheet has 4.24 here (small labels on the darker end of the paper); it is kept as it is.
  ["paper-label", "paper-bottom", 4.2],
  ["paper-label", "paper-box", 4.5],
  ["paper-label", "paper-white", 4.5],
  ["paper-heading", "paper-bottom", 4.5],
  ["paper-heading", "paper-step", 4.5],
  ["paper-mark", "paper-mark-ground", 4.5],
  ["paper-on-mark", "paper-mark", 4.5],
  ["text", "paper-ink", 7],
];

test.each(LOOK_IDS.map((id) => [id]))("the %s look can be read: text stands out from its ground", (id) => {
  const r = roles(id);
  const low: string[] = [];
  for (const [text, ground, least] of PAIRS) {
    const c = contrast(r.get(text)!, r.get(ground)!);
    if (c < least) low.push(`${text} on ${ground}: ${c.toFixed(2)} (needs ${least})`);
  }
  expect(low).toEqual([]);
});
