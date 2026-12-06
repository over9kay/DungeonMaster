// Checks the games' packs of a skill folder the way the Table itself does when it reads them, so that a Setup is
// never built with a pack the installed Table would refuse. Used by prepare-dist.mjs and check-dist.mjs.
// (The Table's own code is TypeScript; Node 24 and later read it as it is.)
import path from "node:path";
import { loadPacks } from "../server/systems/registry.ts";

/** The pack every campaign from before the packs is played with: without it no old campaign can be started. */
const NEEDED = "bol";

/** Every problem with the packs in `skillDir\systems`, each as one plain sentence; empty when all are sound. */
export function packProblems(skillDir) {
  const packs = loadPacks(path.join(skillDir, "systems"));
  const problems = [...packs.values()].filter((state) => !state.ok).map((state) => state.problem);
  if (!packs.has(NEEDED)) problems.push(`The rules pack "${NEEDED}" is missing.`);
  return problems;
}
