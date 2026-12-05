import fs from "node:fs";
import path from "node:path";

// The Table's small JSON files (config.json, settings.json) hold one object, and the owner may edit them by hand.

export type JsonObjectRead = { status: "missing" } | { status: "damaged" } | { status: "ok"; value: Record<string, unknown> };

/**
 * Reads a file holding one JSON object, without the invisible mark Notepad may put at its start.
 * "damaged" when the file is there but cannot be read, is not JSON, or holds something other than an object.
 */
export function readJsonObject(file: string): JsonObjectRead {
  if (!fs.existsSync(file)) return { status: "missing" };
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { status: "damaged" };
    return { status: "ok", value: raw };
  } catch {
    return { status: "damaged" };
  }
}

/**
 * Changes keys in a JSON object file and keeps the rest. A damaged file is never overwritten (a typo
 * made by hand must not cost the owner the rest of the file): then nothing is written and the result is false.
 * Written to a second file first, so a crash never leaves half a file behind. Throws when writing fails.
 */
export function mergeJsonObject(file: string, change: object): boolean {
  const read = readJsonObject(file);
  if (read.status === "damaged") return false;
  const current = read.status === "ok" ? read.value : {};
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ ...current, ...change }, null, 2) + "\n");
  fs.renameSync(tmp, file);
  return true;
}
