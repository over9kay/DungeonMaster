import path from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import type { AccountsInfo } from "../../shared/protocol.ts";
import type { Settings } from "../config.ts";
import { agyStatus, antigravityAppInstalled, findAgy, openAgyInstall, openAgySignIn } from "../gm/agy.ts";
import { AgyGmSession } from "../gm/agyGm.ts";
import { codexStatus, openCodexInstall, openCodexSignIn } from "../gm/codex.ts";
import { CodexGmSession } from "../gm/codexGm.ts";
import { GmSession, type GmOptions, type GmRunner } from "../gm/gm.ts";
import { providerOf } from "../gm/gmProvider.ts";
import { GmModels, fetchModels } from "../gm/models.ts";

/**
 * Which AI plays the GM: chosen in the window, changeable while playing, remembered. Claude plays on this PC's Claude
 * sign-in. Google plays through its Antigravity CLI, and ChatGPT through OpenAI's Codex, when that program is
 * installed and signed in on this PC: each is looked for at the start, each time the Accounts & keys page asks, and
 * when a window opened there for signing in or installing has closed; the menu offers its models once it is ready.
 */
export function gmChoice(deps: {
  settings: Settings;
  save: (change: Partial<Settings>) => boolean;
  appData: string;
  announceModels: () => void;
  /** Where OpenAI's Codex is on this PC now (startup\speechAndPictures.ts: the painter uses the same one). */
  codexBin: () => string | null;
}) {
  const models = new GmModels({ chosen: deps.settings.model, onChange: (model) => deps.save({ model }) });
  const checkGoogle = async () => {
    const bin = findAgy();
    const found = await agyStatus(bin, undefined, { app: bin === null && antigravityAppInstalled() });
    if (models.setGoogle(found)) deps.announceModels();
    return { ...found.line, installed: found.installed, ...(found.allowance.length ? { allowance: found.allowance } : {}) };
  };
  const checkChatgpt = async (): Promise<AccountsInfo["chatgpt"]> => {
    const found = await codexStatus(deps.codexBin());
    if (models.setChatgpt(found)) deps.announceModels();
    return { ...found.line, installed: found.installed, ...(found.allowance.length ? { allowance: found.allowance } : {}) };
  };
  // Google's models play through its Antigravity CLI, ChatGPT's through Codex; every other model is Claude's.
  const makeGm = (opts: GmOptions): GmRunner => {
    const ai = providerOf(opts.model);
    if (ai === "google")
      return new AgyGmSession(opts, {
        bin: () => findAgy(),
        workBase: path.join(deps.appData, "google-gm"),
        onModels: (list) => {
          if (models.setGoogleModels(list)) deps.announceModels();
        },
      });
    if (ai === "chatgpt")
      return new CodexGmSession(opts, {
        bin: deps.codexBin,
        workBase: path.join(deps.appData, "chatgpt-gm"),
        onModels: (list) => {
          if (models.setOtherModels("chatgpt", list)) deps.announceModels();
        },
      });
    return new GmSession(opts);
  };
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
  /** Opens Google's sign-in in a window of its own; false when its CLI is not on this PC. onClosed: that window has closed. */
  const openGoogleSignIn = (onClosed?: () => void) => {
    const bin = findAgy();
    return bin !== null && openAgySignIn(bin, onClosed);
  };
  /** Opens a window in which winget installs Google's Antigravity CLI; false where that cannot be done. */
  const installGoogle = (onClosed?: () => void) => openAgyInstall(onClosed);
  /** Looks for OpenAI's Codex at the start, and says in the log what it found. */
  const lookForChatgpt = () =>
    void checkChatgpt()
      .then((c) => console.log(c.state === "ok" ? "OpenAI's Codex is signed in with ChatGPT: ChatGPT can play the GM." : c.installed ? "OpenAI's Codex is installed but not signed in with ChatGPT." : "OpenAI's Codex is not installed."))
      .catch((e) => console.error("Could not look for OpenAI's Codex:", e instanceof Error ? e.message : e));
  /** Opens Codex's sign-in (with a ChatGPT account) in a window of its own; false when Codex is not on this PC. */
  const openChatgptSignIn = (onClosed?: () => void) => {
    const bin = deps.codexBin();
    return bin !== null && openCodexSignIn(bin, onClosed);
  };
  /** Opens a window in which OpenAI's own installer installs Codex; false where that cannot be done. */
  const installChatgpt = (onClosed?: () => void) => openCodexInstall(onClosed);
  return { models, checkGoogle, checkChatgpt, makeGm, askClaudeModels, lookForGoogle, lookForChatgpt, openGoogleSignIn, installGoogle, openChatgptSignIn, installChatgpt };
}
export type GmChoice = ReturnType<typeof gmChoice>;
