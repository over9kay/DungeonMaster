import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { parseParty } from "../server/party.ts";
import { changeHeroStat, writePartyFile } from "../server/partyEdit.ts";

const md = fs.readFileSync(path.join(import.meta.dirname, "fixtures", "party-session1.md"), "utf8");

function ok(r: ReturnType<typeof changeHeroStat>) {
  if (!r.ok) throw new Error(`refused: ${r.reason}`);
  return r;
}

test("only the one number changes; the rest of the line and the file stay as they were", () => {
  const r = ok(changeHeroStat(md, "Bear", "Lifeblood", -1));
  expect(r.from).toEqual({ current: 13, max: 15 });
  expect(r.to).toEqual({ current: 12, max: 15 });
  expect(r.text).toBe(md.replace("Lifeblood: 13/15   Hero Points: 3/5", "Lifeblood: 12/15   Hero Points: 3/5"));
  const hp = ok(changeHeroStat(md, "bear", "Hero Points", 1));
  expect(hp.text).toBe(md.replace("Lifeblood: 13/15   Hero Points: 3/5", "Lifeblood: 13/15   Hero Points: 4/5"));
  expect(parseParty(hp.text).heroes[0].heroPoints).toEqual(hp.to);
  // Wolf's block is a different one.
  const wolf = ok(changeHeroStat(md, "Wolf", "Lifeblood", -3));
  expect(wolf.text).toBe(md.replace("Lifeblood: 11/11   Hero Points: 2/5", "Lifeblood: 8/11   Hero Points: 2/5"));
  expect(parseParty(wolf.text).heroes.map((h) => h.lifeblood)).toEqual([{ current: 13, max: 15 }, { current: 8, max: 11 }]);
});

test("CRLF line ends and a BOM are kept", () => {
  const crlf = "﻿" + md.replace(/\n/g, "\r\n");
  const r = ok(changeHeroStat(crlf, "Bear", "Lifeblood", 2));
  expect(r.text).toBe(crlf.replace("Lifeblood: 13/15", "Lifeblood: 15/15"));
  expect(r.text.startsWith("﻿")).toBe(true);
  expect(r.text.split("\r\n").length).toBe(crlf.split("\r\n").length);
});

test("trailing words after the pair survive, and a number going from one digit to two is fine", () => {
  const text = "## Bear of Valgard (player: Anna)\nLifeblood: 9/15 (wounded)\n";
  const r = ok(changeHeroStat(text, "Bear", "Lifeblood", 1));
  expect(r.text).toBe("## Bear of Valgard (player: Anna)\nLifeblood: 10/15 (wounded)\n");
  const neg = ok(changeHeroStat("## Bear\n  Lifeblood:  0 / 15\n", "Bear", "Lifeblood", -2));
  expect(neg.text).toBe("## Bear\n  Lifeblood:  -2 / 15\n");
  expect(ok(changeHeroStat(neg.text, "Bear", "Lifeblood", 3)).text).toBe("## Bear\n  Lifeblood:  1 / 15\n");
});

test("with two Lifeblood lines in a block, the last one (the one shown) is changed", () => {
  const text = "## Bear\nLifeblood: 10/15\nNotes: hurt\nLifeblood: 7/15\n\n## Wolf\nLifeblood: 5/5\n";
  const r = ok(changeHeroStat(text, "Bear", "Lifeblood", -1));
  expect(r.text).toBe("## Bear\nLifeblood: 10/15\nNotes: hurt\nLifeblood: 6/15\n\n## Wolf\nLifeblood: 5/5\n");
  expect(parseParty(r.text).heroes[0].lifeblood).toEqual({ current: 6, max: 15 });
});

test("a pair after two spaces counts, a lookalike key does not", () => {
  const text = "## Bear\nMax Lifeblood: 20/20\nHero Points: 1/5  Lifeblood: 4/9\n";
  const r = ok(changeHeroStat(text, "Bear", "Lifeblood", 1));
  expect(r.text).toBe("## Bear\nMax Lifeblood: 20/20\nHero Points: 1/5  Lifeblood: 5/9\n");
});

test("a missing or doubled hero, the rules and a companion are refused", () => {
  expect(changeHeroStat(md, "Izzara", "Lifeblood", -1).ok).toBe(false);
  expect(changeHeroStat(md, "Nobody", "Lifeblood", -1).ok).toBe(false);
  expect(changeHeroStat("## Table rules\nLifeblood: 3/5\n", "Table rules", "Lifeblood", -1).ok).toBe(false);
  expect(changeHeroStat("## Companion: Izzara\nLifeblood: 3/5\n", "Izzara", "Lifeblood", -1).ok).toBe(false);
  expect(changeHeroStat("## Bear of Valgard\nLifeblood: 3/5\n## Bear the Second\nLifeblood: 3/5\n", "Bear", "Lifeblood", -1).ok).toBe(true);
  expect(changeHeroStat("## Bear of Valgard\nLifeblood: 3/5\n## Bear of Urceb\nLifeblood: 3/5\n", "Bear", "Lifeblood", -1).ok).toBe(false);
  // No such number, or the last such field is not a number pair: the GM keeps it.
  expect(changeHeroStat("## Bear\nHero Points: 3/5\n", "Bear", "Lifeblood", -1).ok).toBe(false);
  expect(changeHeroStat("## Bear\nLifeblood: 3/5\nLifeblood: unknown\n", "Bear", "Lifeblood", -1).ok).toBe(false);
  expect(changeHeroStat(md, "Bear", "Lifeblood", 0.5).ok).toBe(false);
});

test("Lifeblood stops at max and at minus max; Hero Points stop at 0 and may go above max", () => {
  const full = ok(changeHeroStat("## Bear\nLifeblood: 15/15\n", "Bear", "Lifeblood", 1));
  expect(full.from).toEqual(full.to);
  expect(full.text).toBe("## Bear\nLifeblood: 15/15\n");
  const floor = ok(changeHeroStat("## Bear\nLifeblood: -15/15\n", "Bear", "Lifeblood", -1));
  expect(floor.to.current).toBe(-15);
  expect(ok(changeHeroStat("## Bear\nLifeblood: 14/15\n", "Bear", "Lifeblood", 5)).to.current).toBe(15);
  // A number the GM set above the max is not pushed down by a +.
  expect(ok(changeHeroStat("## Bear\nLifeblood: 17/15\n", "Bear", "Lifeblood", 1)).to.current).toBe(17);
  expect(ok(changeHeroStat("## Bear\nLifeblood: 17/15\n", "Bear", "Lifeblood", -1)).to.current).toBe(16);
  const zero = ok(changeHeroStat("## Bear\nHero Points: 0/5\n", "Bear", "Hero Points", -1));
  expect(zero.from).toEqual(zero.to);
  expect(ok(changeHeroStat("## Bear\nHero Points: 5/5\n", "Bear", "Hero Points", 1)).text).toBe("## Bear\nHero Points: 6/5\n");
  expect(ok(changeHeroStat("## Bear\nHero Points: 99/5\n", "Bear", "Hero Points", 1)).to.current).toBe(99);
});

test("writePartyFile replaces party.md whole and leaves no temporary file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "party-edit-"));
  fs.writeFileSync(path.join(dir, "party.md"), md);
  const r = ok(changeHeroStat(md, "Bear", "Lifeblood", -1));
  writePartyFile(dir, r.text);
  expect(fs.readFileSync(path.join(dir, "party.md"), "utf8")).toBe(r.text);
  expect(fs.readdirSync(dir)).toEqual(["party.md"]);
  expect(() => writePartyFile(path.join(dir, "missing", "deeper"), "x")).toThrow();
});
