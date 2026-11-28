// Refuses an installer build that holds anything private or misses a part. Run after electron-builder.
import path from "node:path";
import { checkTree } from "./distCheck.mjs";

const app = path.resolve(import.meta.dirname, "..", "dist-installer", "win-unpacked", "resources", "app");
const problems = checkTree(app);
if (problems.length) {
  console.error(`The installer build is NOT fine to use:\n- ${problems.slice(0, 50).join("\n- ")}`);
  process.exit(1);
}
console.log("Checked: nothing private in the installer, and every part the Table needs is there.");
