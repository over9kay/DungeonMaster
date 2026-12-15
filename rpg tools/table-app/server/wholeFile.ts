import fs from "node:fs";

/**
 * Writes a file whole: first beside it as `<file>.tmp`, then renamed over it, so a crash never leaves half a
 * file behind. Throws when that fails, and then leaves no `.tmp` lying about.
 */
export function writeWholeFile(file: string, text: string): void {
  const tmp = `${file}.tmp`;
  try {
    fs.writeFileSync(tmp, text, "utf8");
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}
