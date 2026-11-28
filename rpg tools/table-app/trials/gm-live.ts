// Throwaway live check of GmSession against the real GM.
import os from "node:os";
import { PROGRAM, SKILLS_DIR } from "../server/config.ts";
import { GmSession } from "../server/gm.ts";
import { resolvePaths } from "../server/paths.ts";
import { buildTableNote } from "../server/round.ts";

delete process.env.ANTHROPIC_API_KEY;
const paths = resolvePaths({ program: PROGRAM, env: process.env, home: os.homedir() });
const gm = new GmSession({
  projectRoot: paths.campaigns,
  skillsDir: SKILLS_DIR,
  privateDirs: paths.privateDirs,
  tableNote: buildTableNote({ campaignFolder: "campaign", lanes: [] }),
});
gm.on("delta", (_id, t) => process.stdout.write(t));
gm.on("done", () => process.stdout.write("\n[done]\n"));
gm.on("error", (m) => console.log("\n[error]", m));
gm.on("session", (id) => console.log("[session]", id));
const started = Date.now();
await gm.send(
  process.argv[2] ??
    "Rules question only, do not start a session: what does a Hero Point reroll do? Then roll 2d6 with your dice tool and show the result.",
);
console.log(`[finished in ${Math.round((Date.now() - started) / 1000)}s]`);
