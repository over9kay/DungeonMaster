import type { GameNow, SystemInfo } from "../shared/protocol.ts";

/**
 * The program's version and the versions of the games' packs, in one line: "The Table 2.0.0 · Lemuria 1.8.0 · Fate 1.2.0".
 * Two PCs that show the same line play by the same rules. Empty when nothing is known.
 */
export function versionsLine(version: string | null, games: (SystemInfo | GameNow)[]): string {
  const parts = [version ? `The Table ${version}` : null];
  for (const g of games) {
    if ("problem" in g && g.problem) continue;
    const { badge, version: v } = g as { badge: string; version?: string };
    if (v) parts.push(`${badge} ${v}`);
  }
  return parts.filter(Boolean).join(" · ");
}
