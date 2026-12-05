import fs from "node:fs";
import path from "node:path";
import { format } from "node:util";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * The window has no black console, so everything the Table says is also written to
 * <dir>\table.log. At start a log over 5 MB becomes table.old.log (one older log is kept).
 */
export function logToFile(dir: string): string {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "table.log");
  try {
    if (fs.statSync(file).size > MAX_BYTES) fs.renameSync(file, path.join(dir, "table.old.log"));
  } catch {
    // no log yet
  }
  const write = (level: string, args: unknown[]) => {
    try {
      fs.appendFileSync(file, `${new Date().toISOString()} ${level} ${format(...args)}\n`);
    } catch {
      // a log that cannot be written must never stop the Table
    }
  };
  for (const [name, level] of [["log", "info "], ["warn", "warn "], ["error", "error"]] as const) {
    const original = console[name].bind(console);
    console[name] = (...args: unknown[]) => {
      write(level, args);
      original(...args);
    };
  }
  console.log("---- The Lemuria Table starts ----");
  return file;
}
