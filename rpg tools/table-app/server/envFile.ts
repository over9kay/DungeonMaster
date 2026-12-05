import fs from "node:fs";

// The key files (cloudflare.env, azure.env) are plain KEY=value lines that the owner may also edit by hand.

/**
 * Reads the KEY=value lines of a key file. Null when the file cannot be read.
 * Other lines (explanations, blank lines) are skipped; quotes around a value are dropped; a later line wins.
 * The invisible mark Notepad may put at the start of the file counts as space, so the first line still reads.
 */
export function readEnv(file: string): Record<string, string> | null {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/);
    if (m) values[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return values;
}

/**
 * Sets values in a KEY=value file and leaves every other line (the explanations in it) as it
 * is. Written to a second file first, so a crash never leaves half a key behind.
 */
export function writeEnv(file: string, values: Record<string, string>): void {
  let lines: string[] = [];
  try {
    lines = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
  } catch {
    // no file yet
  }
  while (lines.length && lines.at(-1) === "") lines.pop();
  const left = new Map(Object.entries(values));
  const out = lines.map((line) => {
    const name = line.match(/^\s*([A-Z_]+)\s*=/)?.[1];
    if (name === undefined || !left.has(name)) return line;
    const value = left.get(name)!;
    left.delete(name);
    return `${name}=${value}`;
  });
  for (const [name, value] of left) out.push(`${name}=${value}`);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, out.join("\n") + "\n");
  fs.renameSync(tmp, file);
}
