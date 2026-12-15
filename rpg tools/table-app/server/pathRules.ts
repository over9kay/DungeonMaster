import fs from "node:fs";
import path from "node:path";

// The Table is a Windows program: its paths follow Windows' rules (a drive letter, either slash, letters without their
// case), whatever system it is checked on, so the checks behave the same everywhere. Only where it does not run on
// Windows (the tests in a cloud session, a developer's Mac) does a path of that system's own shape (/tmp/...) follow
// that system's rules, so the same code also works with real folders there. On Windows nothing here changes anything.

const onWindows = process.platform === "win32";

/** A set of path rules: Windows' (path.win32) or those of a system that uses only "/" (path.posix). */
export type PathRules = typeof path.win32;

/** The rules a path follows: Windows' own, except a /-path on a system that is not Windows. */
export function rulesOf(p: string): PathRules {
  return !onWindows && p.startsWith("/") ? path.posix : path.win32;
}

/** The full path, by the path's own rules. */
export function fullPath(p: string): string {
  return rulesOf(p).resolve(p);
}

/**
 * The parts joined onto `base`, by the rules of `base`. A part may be written with Windows' backslashes (a relative
 * path saved on Windows): where the rules are not Windows' they are read as separators too.
 */
export function joinPath(base: string, ...parts: string[]): string {
  const rules = rulesOf(base);
  return rules.join(base, ...(rules === path.posix ? parts.map((p) => p.replace(/\\/g, "/")) : parts));
}

/** `p` taken from `base` (a full path stays as it is), by the rules of `base`. */
export function resolveFrom(base: string, p: string): string {
  const rules = rulesOf(base);
  return rules.resolve(base, rules === path.posix ? p.replace(/\\/g, "/") : p);
}

/** True when the two paths can be compared at all: both follow the same rules. */
export function sameRules(a: string, b: string): boolean {
  return rulesOf(a) === rulesOf(b);
}

/**
 * The file or folder as it stands on disk, its name taken without case as Windows takes it: `p` itself when it is
 * there, else the entry beside it whose name differs only in its capitals (on a system whose disks keep the cases
 * apart, where the tests run in a cloud session), else null.
 */
export function onDiskAnyCase(p: string): string | null {
  if (fs.existsSync(p)) return p;
  const rules = rulesOf(p);
  const dir = rules.dirname(p);
  const name = rules.basename(p).toLowerCase();
  try {
    const entry = fs.readdirSync(dir).find((e) => e.toLowerCase() === name);
    return entry === undefined ? null : rules.join(dir, entry);
  } catch {
    return null;
  }
}
