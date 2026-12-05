import { createHash } from "node:crypto";
import path from "node:path";

const SEGMENT = "[A-Za-z0-9 _.()-]+";
const PICTURE_PATH = new RegExp(`^(/${SEGMENT}){1,3}\\.(jpg|jpeg|png|svg)$`, "i");

/**
 * Turns the part of a picture address after "/pictures" into a file inside the campaign's
 * pictures folder. Null for anything else: other folders, other file types, path tricks.
 */
export function resolvePicture(campaignDir: string, urlPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (!PICTURE_PATH.test(decoded)) return null;
  const segments = decoded.split("/").slice(1);
  if (segments.some((s) => s === "." || s === ".." || s.trim() !== s || s.endsWith("."))) return null;
  const base = path.win32.join(campaignDir, "pictures");
  const file = path.win32.join(base, ...segments);
  const rel = path.win32.relative(base, file);
  return rel.startsWith("..") || path.win32.isAbsolute(rel) ? null : file;
}

/**
 * A hero's name as a safe file name for their portrait. A name that had to be changed to be
 * safe (accents, other alphabets, device names such as CON) gets a short fingerprint of the
 * real name added, so two different heroes never share a file.
 */
export function portraitFile(hero: string): string {
  const safe = hero.normalize("NFKD").replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, " ");
  const reserved = /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(safe);
  if (safe && safe === hero && !reserved) return `pictures/heroes/${safe}.jpg`;
  const fingerprint = createHash("sha256").update(hero).digest("hex").slice(0, 6);
  return `pictures/heroes/${safe || "hero"}-${fingerprint}.jpg`;
}
