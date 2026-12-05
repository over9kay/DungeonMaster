import { spawn } from "node:child_process";
import fs from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { RunResult } from "./install.ts";

const KEEP = 20_000;
/** One step of an install may take long (PyTorch is about 2.5 GB), but not forever. */
const STEP_TIMEOUT_MS = 60 * 60_000;
const DOWNLOAD_TIMEOUT_MS = 20 * 60_000;

/** Runs a program without a window and keeps the end of what it printed. No shell is involved. */
export function runQuietly(command: string, args: string[], env: Record<string, string>): Promise<RunResult> {
  return new Promise((resolve) => {
    let output = "";
    const child = spawn(command, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...env } });
    const keep = (chunk: Buffer) => {
      output = (output + chunk.toString("utf8")).slice(-KEEP);
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    const timer = setTimeout(() => child.kill(), STEP_TIMEOUT_MS);
    child.once("error", (e) => (clearTimeout(timer), resolve({ code: null, output: output + String(e) })));
    child.once("exit", (code) => (clearTimeout(timer), resolve({ code, output })));
  });
}

/** Downloads a file; it appears under its name only once it is complete. */
export async function downloadFile(url: string, file: string): Promise<void> {
  const res = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS), redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`download failed: ${res.status} ${url}`);
  const partial = `${file}.partial`;
  try {
    await pipeline(Readable.fromWeb(res.body as import("node:stream/web").ReadableStream), fs.createWriteStream(partial));
    fs.renameSync(partial, file);
  } catch (e) {
    fs.rmSync(partial, { force: true });
    throw e;
  }
}
