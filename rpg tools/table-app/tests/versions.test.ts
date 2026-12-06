import { expect, test } from "vitest";
import { versionsLine } from "../web/versions.ts";

test("the versions line names the program and each usable pack by its badge, and leaves out what is not known", () => {
  const ok = (badge: string, version?: string) => ({ id: badge.toLowerCase(), name: badge, campaign: "c", character: "h", characters: "hs", look: "torchlit" as const, badge, box: [], ...(version ? { version } : {}) });
  expect(versionsLine("2.0.0", [ok("Lemuria", "1.8.0"), ok("Fate", "1.2.0"), { id: "broken", problem: "no" }, ok("Odd")])).toBe("The Table 2.0.0 · Lemuria 1.8.0 · Fate 1.2.0");
  expect(versionsLine(null, [ok("Lemuria", "1.8.0")])).toBe("Lemuria 1.8.0");
  expect(versionsLine(null, [])).toBe("");
});
