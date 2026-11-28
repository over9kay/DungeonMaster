import fs from "node:fs";
import path from "node:path";

const win = path.win32;

export type AddonId = "speech" | "pictures";

/** Where an add-on's Python code lives in the program folder. */
export const CODE_FOLDER: Record<AddonId, string> = { speech: "speech", pictures: "pictures-local" };
/** Written last by an install: a folder without it is an unfinished install. */
export const MARKER = "installed.json";

export interface Located {
  /** The Python that runs the helper. */
  python: string;
  /** The helper's code (service.py), in the program folder. */
  codeDir: string;
  /** Speech only: the folder with the Piper voices. */
  voicesDir?: string;
  /** Installed from the window: its downloaded models live here too, so removing it frees them. */
  modelsDir?: string;
  /** "addon": installed from the window; "program": made by hand in the program folder (the old way). */
  where: "addon" | "program";
}

/** The add-on's own folder. */
export function addonDir(addons: string, id: AddonId): string {
  return win.join(addons, id);
}

/** Which installation of an add-on is used: the one from the window first, then the old hand-made one. */
export function locateAddon(id: AddonId, opts: { addons: string; program: string; exists?: (p: string) => boolean }): Located | null {
  const exists = opts.exists ?? fs.existsSync;
  const codeDir = win.join(opts.program, CODE_FOLDER[id]);
  const dir = addonDir(opts.addons, id);
  const python = win.join(dir, "venv", "Scripts", "python.exe");
  if (exists(win.join(dir, MARKER)) && exists(python)) {
    return { python, codeDir, ...(id === "speech" ? { voicesDir: win.join(dir, "voices") } : {}), modelsDir: win.join(dir, "models"), where: "addon" };
  }
  const old = win.join(codeDir, ".venv", "Scripts", "python.exe");
  if (exists(old)) return { python: old, codeDir, ...(id === "speech" ? { voicesDir: win.join(codeDir, "voices") } : {}), where: "program" };
  return null;
}
