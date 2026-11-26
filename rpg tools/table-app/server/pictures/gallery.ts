import fs from "node:fs";
import path from "node:path";
import type { GalleryItem } from "../../shared/protocol.ts";
import { resolvePicture } from "./files.ts";

const PICTURE = /\.(jpg|jpeg|png|svg)$/i;
const MAX_ITEMS = 600;

const tidy = (s: string) => s.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
const unescapeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** The words under a picture: what was saved with it, or else its file name made readable. */
function captionFor(file: string, folder: string): string {
  const stem = file.replace(/\.[^.]+$/, "");
  try {
    // Painted pictures keep their caption with the prompt.
    const saved = fs.readFileSync(`${stem}.prompt.txt`, "utf8").match(/^Caption:\s*(.+)$/m)?.[1];
    if (saved && tidy(saved)) return tidy(saved);
  } catch {
    // no prompt beside it
  }
  if (/\.svg$/i.test(file)) {
    try {
      // A map has its data beside it.
      const title = JSON.parse(fs.readFileSync(`${stem}.json`, "utf8"))?.title;
      if (typeof title === "string" && tidy(title)) return tidy(title);
    } catch {
      // not a map
    }
    try {
      // Other drawings carry their heading inside.
      const head = fs.readFileSync(file, "utf8").slice(0, 4000);
      const title = head.match(/<title>([^<]{1,200})<\/title>/)?.[1] ?? head.match(/<text\b[^>]*>([^<]{1,200})<\/text>/)?.[1];
      if (title && tidy(unescapeXml(title))) return tidy(unescapeXml(title));
    } catch {
      // unreadable: the file name will do
    }
  }
  const name = path.basename(stem).replace(/-\d+$/, "");
  if (folder === "heroes") return tidy(name.replace(/-[0-9a-f]{6}$/, "")) || "Hero";
  const words = name.replace(/^\d{4,6}-/, "").replace(/-/g, " ").trim();
  return tidy(words ? words[0].toUpperCase() + words.slice(1) : "Picture");
}

/**
 * Every picture, map and drawing in a campaign's pictures folder, oldest first: the hero
 * portraits, then day by day in the order they were made. Never throws.
 */
export function listGallery(campaignDir: string): GalleryItem[] {
  const base = path.join(campaignDir, "pictures");
  let folders: string[];
  try {
    folders = fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {
    return [];
  }
  // "heroes" first, then the days in order (their names sort by date).
  folders.sort((a, b) => (a === "heroes" ? -1 : b === "heroes" ? 1 : a.localeCompare(b)));
  const out: GalleryItem[] = [];
  for (const folder of folders) {
    let files: string[];
    try {
      files = fs.readdirSync(path.join(base, folder), { withFileTypes: true }).filter((f) => f.isFile() && PICTURE.test(f.name)).map((f) => f.name);
    } catch {
      continue;
    }
    for (const name of files.sort((a, b) => a.localeCompare(b))) {
      const rel = `/${folder}/${name}`;
      // Only what the Table would also serve: no odd names, nothing outside the folder.
      const file = resolvePicture(campaignDir, rel);
      if (!file) continue;
      let stamp = 0;
      try {
        stamp = Math.floor(fs.statSync(file).mtimeMs);
      } catch {
        continue;
      }
      // The stamp makes the browser fetch a portrait or map again after it was redone.
      out.push({ url: `/pictures/${encodeURIComponent(folder)}/${encodeURIComponent(name)}?v=${stamp}`, caption: captionFor(file, folder) });
    }
  }
  return out.slice(-MAX_ITEMS);
}
