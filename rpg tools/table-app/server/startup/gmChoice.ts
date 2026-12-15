import path from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import type { Settings } from "../config.ts";
import { agyStatus, findAgy, openAgySignIn } from "../gm/agy.ts";
import { AgyGmSession } from "../gm/agyGm.ts";
import { GmSession, type GmOptions, type GmRunner } from "../gm/gm.ts";
import { providerOf } from "../gm/gmProvider.ts";
import { GmModels, fetchModels } from "../gm/models.ts";

/**
 * Which AI plays the GM: chosen in the window, changeable while playing, remembered. Claude plays on this PC's Claude
 * sign-in. Google plays through its Antigravity CLI when that is installed and signed in on this PC: it is looked for
 * at the start and each time the Accounts & keys page asks; the menu offers Google's models once it is ready.
 */
export function gmChoice(deps: { settings: Settings; save: (change: Partial<Settings>) => boolean; appData: string; announceModels: () => void }) {
  const models = new GmModels({ chosen: deps.settings.model, onChange: (model) => deps.save({ model }) });
  const checkGoogle = async () => {
    const found = await agyStatus(findAgy());
    if (models.setGoogle(found)) deps.announceModels();
    return { ...found.line, installed: found.installed };
  };
  // Google's models play through its Antigravity CLI; every other model is Claude's.
  const makeGm = (opts: GmOptions): GmRunner =>
    providerOf(opts.model) === "google"
      ? new AgyGmSession(opts, {
          bin: () => findAgy(),
          workBase: path.join(deps.appData, "google-gm"),
          onModels: (list) => {
            if (models.setGoogleModels(list)) deps.announceModels();
          },
        })
      : new GmSession(opts);
  // Claude is asked which models this login offers; until it answers a built-in list is shown.
  const askClaudeModels = () =>
    void fetchModels(query)
      .then((list) => {
        models.setList(list);
        deps.announceModels();
      })
      .catch((e) => console.error("Could not ask Claude for its list of models:", e instanceof Error ? e.message : e));
  /** Looks for Google's CLI at the start, and says in the log what it found. */
  const lookForGoogle = () =>
    void checkGoogle()
      .then((g) => console.log(g.state === "ok" ? "Google's Antigravity CLI is signed in: Google can play the GM." : g.installed ? "Google's Antigravity CLI is installed but not ready." : "Google's Antigravity CLI is not installed."))
      .catch((e) => console.error("Could not look for Google's Antigravity CLI:", e instanceof Error ? e.message : e));
  /** Opens Google's sign-in in a window of its own; false when its CLI is not on this PC. */
  const openGoogleSignIn = () => {
    const bin = findAgy();
    return bin !== null && openAgySignIn(bin);
  };
  return { models, checkGoogle, makeGm, askClaudeModels, lookForGoogle, openGoogleSignIn };
}
export type GmChoice = ReturnType<typeof gmChoice>;
