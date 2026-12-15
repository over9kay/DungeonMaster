import { spawn } from "node:child_process";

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
    // Codex is a Node program: it is run with the same Node the Table runs on. No shell is
    // involved, so nothing in the picture's description can be read as a command. In the window,
    // process.execPath is the window program; ELECTRON_RUN_AS_NODE makes it run as plain Node.
    const child = spawn(process.execPath, [bin, ...args], { cwd: opts.cwd, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } });
    const keep = (chunk: Buffer) => {
      if (output.length < opts.maxOutput) output += chunk.toString("utf8");
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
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

/** What "codex login status" prints. The sign-in file itself is never read. */
export async function codexLoginStatus(bin: string): Promise<string> {
  const run = await runCodex(bin, ["login", "status"], { timeoutMs: 15_000, maxOutput: 4000 });
  if (run.error) throw run.error;
  return run.output;
}
