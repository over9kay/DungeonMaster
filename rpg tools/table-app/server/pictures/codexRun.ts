import { spawnCodex } from "../gm/codex.ts";

/** How a run of the Codex program ended, and what it printed. */
export interface CodexRun {
  code: number | null;
  output: string;
  timedOut: boolean;
}

/**
 * Runs OpenAI's Codex program (used by the ChatGPT painter and by the Accounts page).
 * It never rejects: a program that could not be started gives `code: null` and the error.
 */
export function runCodex(
  bin: string,
  args: string[],
  opts: { cwd?: string; timeoutMs: number; maxOutput: number },
): Promise<CodexRun & { error?: Error }> {
  return new Promise((resolve) => {
    let output = "";
    let timedOut = false;
    // Codex's own script runs on the same Node the Table runs on (in the window, ELECTRON_RUN_AS_NODE makes the window
    // program plain Node); an installed codex.exe runs as it is. No shell is involved, so nothing in the picture's
    // description can be read as a command, and no developer key is passed on.
    let child: ReturnType<typeof spawnCodex>;
    try {
      child = spawnCodex(bin, args, { cwd: opts.cwd, stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) {
      return resolve({ code: null, output, timedOut, error: e instanceof Error ? e : new Error(String(e)) });
    }
    const keep = (chunk: Buffer) => {
      if (output.length < opts.maxOutput) output += chunk.toString("utf8");
    };
    child.stdout?.on("data", keep);
    child.stderr?.on("data", keep);
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, opts.timeoutMs);
    const done = (code: number | null, error?: Error) => {
      clearTimeout(timer);
      resolve(error ? { code, output, timedOut, error } : { code, output, timedOut });
    };
    child.once("error", (e) => done(null, e));
    child.once("exit", (code) => done(code));
  });
}
