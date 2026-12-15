import { expect, test } from "vitest";
import { mergeUntold, untoldLine, type Untold } from "../server/table/untold.ts";

const lb = (from: string, to: string): Untold => ({ key: "hero:Bear:lb", label: "Bear Lifeblood", from, to, kind: "change" });

test("merging keeps the first `from` and the last `to` per key", () => {
  const list = mergeUntold(mergeUntold([], [lb("13/15", "12/15")]), [lb("12/15", "11/15")]);
  expect(list).toEqual([lb("13/15", "11/15")]);
});

test("a change and its reverse drop out", () => {
  const list = mergeUntold([lb("13/15", "12/15"), { key: "turn", label: "Turn", from: "Bear", to: "Goblins", kind: "change" }], [lb("12/15", "13/15")]);
  expect(list.map((u) => u.key)).toEqual(["turn"]);
  expect(mergeUntold([], [lb("5/15", "5/15")])).toEqual([]);
});

test("the line reads as one plain sentence, with conditions worded", () => {
  const list: Untold[] = [
    lb("13/15", "11/15"),
    { key: "foe:goblins:count", label: "Goblins standing", from: "6", to: "5", kind: "change" },
    { key: "turn", label: "Turn", from: "Bear", to: "Goblins", kind: "change" },
    { key: "cond:Bear:stunned", label: "Bear", from: "off", to: "on", kind: "condition" },
    { key: "cond:Chief:prone", label: "Chief", from: "on", to: "off", kind: "condition" },
  ];
  expect(untoldLine(list)).toBe(
    "(Table: since your last reply the players changed on screen: Bear Lifeblood 13/15 → 11/15; Goblins standing 6 → 5; Turn Bear → Goblins; Bear is now stunned; Chief is no longer prone. party.md and the fight already show this; read party.md again before you edit it.)",
  );
  expect(untoldLine([])).toBeNull();
});

test("at most 50 changes are kept, the newest", () => {
  const many = Array.from({ length: 60 }, (_, i): Untold => ({ key: `k${i}`, label: `L${i}`, from: "1", to: "2", kind: "change" }));
  const list = mergeUntold([], many);
  expect(list.length).toBe(50);
  expect(list[0].key).toBe("k10");
  expect(list.at(-1)!.key).toBe("k59");
});
