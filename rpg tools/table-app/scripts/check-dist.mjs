// Refuses an installer build that holds anything private or misses a part. Run after electron-builder.
import path from "node:path";
import { checkTree } from "./distCheck.mjs";
import { packProblems } from "./packCheck.mjs";

const app = path.resolve(import.meta.dirname, "..", "dist-installer", "win-unpacked", "resources", "app");
// What is in the build is checked, not what it was copied from: the packs must be usable as they were packed.
const problems = [...checkTree(app), ...packProblems(path.join(app, "gm-skill"))];
if (problems.length) {
  console.error(`The installer build is NOT fine to use:\n- ${problems.slice(0, 50).join("\n- ")}`);
  process.exit(1);
}
console.log("Checked: nothing private in the installer, every part the Table needs is there, and every rules pack can be used.");
