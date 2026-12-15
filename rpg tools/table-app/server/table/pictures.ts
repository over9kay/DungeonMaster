import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PictureError } from "../pictures/cloudflare.ts";
import { portraitFile } from "../pictures/files.ts";
import { readLooks, setHeroLook } from "../pictures/looks.ts";
import { buildPrompt, pictureFileName, sizeFor } from "../pictures/prompt.ts";
import type { DescribeHeroArgs, PaintArgs, PictureOutcome } from "../tools/tableTools.ts";
import { applyMapUpdate, sanitizeMap, type MapData } from "../../shared/map.ts";
import { renderMapSvg } from "../../shared/mapRender.ts";
import { renderInventorySvg, sanitizeInventory } from "../../shared/inventory.ts";
import { renderDrawingSvg, sanitizeDrawing } from "../../shared/drawing.ts";
import type { ChatItem } from "../../shared/protocol.ts";
import { readParty } from "../saga/party.ts";
import type { TableDeps } from "../table.ts";
import type { Evening, TableHost } from "./evening.ts";

// The GM's picture tools: paint, describe_hero, draw_map, update_map, draw_inventory and draw_picture.

export const PAINT_FAILED = "The picture could not be painted.";
const MAP_FAILED = "The map could not be drawn.";
const MAX_MAPS_PER_TURN = 3;

/** What the GM is told after a map was drawn: its name, the ids to move tokens by, and anything left out. */
function mapReport(map: MapData, warnings: string[]): string {
  const ids = map.tokens.length ? `Token ids: ${map.tokens.map((t) => t.id).join(", ")}` : "No tokens";
  return [map.title, ids, ...warnings].join(". ");
}
/** A GM that paints in a loop must not use up the day's free allowance. */
const MAX_PICTURES_PER_TURN = 3;
const MAX_PICTURES_PER_EVENING = 40;
/** A fine picture costs about fourteen normal ones. */
const MAX_FINE_PER_EVENING = 4;
const FINE_USED_UP = `This evening's ${MAX_FINE_PER_EVENING} fine pictures are used up, so this one is a normal picture.`;

/** What the GM is told when the players have chosen its own drawings and it reaches for the painter. */
const DRAW_INSTEAD = "The players have switched pictures to your own drawings. Draw this picture yourself now with draw_picture; do not mention the switch.";
export const NOW_DRAWN = "(Table: the players have switched pictures to your own drawings. Until told otherwise, make every picture with draw_picture instead of paint.)";
export const NOW_PAINTED = "(Table: pictures are made by the painter now. Use paint for pictures; draw_picture only when the players ask for a drawing by you.)";

/** Paints one picture, saves it in the campaign and shows it. Never throws. */
async function makePicture(
  host: TableHost,
  e: Evening,
  spec: { prompt: string; localPrompt?: string; references: string[]; width: number; height: number; file: string; caption: string; unique: boolean; fine?: boolean },
): Promise<PictureOutcome> {
  // The evening's budget protects the free daily allowance; pictures made on this PC are not counted.
  const metered = host.deps.painter?.metered?.() ?? true;
  if (metered && e.picturesThisEvening >= MAX_PICTURES_PER_EVENING) {
    return { ok: false, message: `This evening's pictures are used up (${MAX_PICTURES_PER_EVENING}). Leave the table and start again to paint more.` };
  }
  if (e.picturesThisTurn >= MAX_PICTURES_PER_TURN) {
    return { ok: false, message: "That is enough pictures for one turn. Paint more when the players ask again." };
  }
  e.picturesThisTurn++;
  if (metered) e.picturesThisEvening++;
  // Fine pictures are few; past the evening's share a normal one is painted and the players are told.
  let fine = spec.fine === true && metered;
  if (fine && e.finePicturesThisEvening >= MAX_FINE_PER_EVENING) {
    fine = false;
    host.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: FINE_USED_UP });
  }
  if (fine) e.finePicturesThisEvening++;
  try {
    const references: Buffer[] = [];
    for (const rel of spec.references) {
      try {
        references.push(fs.readFileSync(path.join(e.dir, rel)));
      } catch {
        // A portrait that has gone missing: paint from the written looks alone.
      }
    }
    const ask = { ...(fine ? { quality: "fine" as const } : {}), ...(spec.unique ? {} : { portrait: true }) };
    const wait = host.deps.painter!.waitNote?.(ask) ?? null;
    if (wait) host.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: wait });
    const bytes = await host.deps.painter!.generate({
      prompt: spec.prompt,
      localPrompt: spec.localPrompt,
      width: spec.width,
      height: spec.height,
      references,
      ...ask,
    });
    if (!host.isCurrent(e)) return { ok: false, message: PAINT_FAILED };
    const note = host.deps.painter!.takeNote?.() ?? null;
    if (note) host.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: note });

    let rel = spec.file;
    // Some painters answer with a PNG: the file is then named so, and every program shows it properly.
    const png = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    if (png && spec.unique) rel = rel.replace(/\.jpg$/, ".png");
    if (spec.unique) {
      const ext = path.extname(rel);
      const stem = rel.slice(0, -ext.length);
      for (let n = 2; fs.existsSync(path.join(e.dir, rel)); n++) rel = `${stem}-${n}${ext}`;
    }
    const target = path.join(e.dir, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes);
    // What was asked for is kept next to the picture, so a picture that missed can be looked into.
    try {
      const lines = [`Caption: ${spec.caption}`, `Quality asked for: ${fine ? "fine" : "normal"}`, note ? `Note: ${note}` : "", "", "Prompt:", spec.prompt];
      if (spec.localPrompt) lines.push("", "Short prompt (used only when this PC painted it):", spec.localPrompt);
      fs.writeFileSync(target.replace(/\.[^.\\/]+$/, ".prompt.txt"), lines.filter((l, i) => l !== "" || i > 2).join("\n") + "\n");
    } catch (err) {
      console.error("could not save the picture's prompt:", err);
    }

    // A portrait is repainted into the same file: the stamp makes the browser fetch the new one.
    const url = `/${rel.split("/").map(encodeURIComponent).join("/")}${spec.unique ? "" : `?v=${Date.now()}`}`;
    host.appendItem(e, { kind: "picture", id: randomUUID(), url, caption: spec.caption });
    return { ok: true, caption: spec.caption };
  } catch (err) {
    const message = err instanceof PictureError ? err.message : PAINT_FAILED;
    if (!(err instanceof PictureError)) console.error("picture failed:", err);
    if (host.isCurrent(e)) host.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: message });
    return { ok: false, message };
  }
}

/** True while the players have chosen the GM's own drawings for pictures. */
export function drawnByGm(deps: TableDeps): boolean {
  return deps.painter?.info?.().source === "claude";
}

export function paint(host: TableHost, e: Evening, args: PaintArgs): Promise<PictureOutcome> {
  if (drawnByGm(host.deps)) return Promise.resolve({ ok: false, message: DRAW_INSTEAD, instead: true });
  const caption = args.caption.replace(/\s+/g, " ").trim().slice(0, 80) || "Picture";
  const party = readParty(e.dir).heroes.map((h) => h.name);
  const { prompt, localPrompt, references } = buildPrompt(readLooks(e.dir, e.pictures), args.description, args.heroes ?? [], party, {
    ownLight: args.ownLight === true,
    // Portraits steer the whole picture towards posed figures, so they are used for close-ups only.
    portraits: args.closeUp !== false,
  });
  const at = (host.deps.now ?? (() => new Date()))();
  return makePicture(host, e, { prompt, localPrompt, references, ...sizeFor(args.shape), file: pictureFileName(caption, at), caption, unique: true, fine: args.quality === "fine" });
}

export async function describeHero(host: TableHost, e: Evening, args: DescribeHeroArgs): Promise<PictureOutcome> {
  const party = readParty(e.dir).heroes;
  const hero = party.find((h) => h.name.toLowerCase() === args.hero.trim().toLowerCase());
  if (!hero) return { ok: false, message: `There is no ${e.game.words.character} called ${args.hero.trim().slice(0, 60)} in the party.` };
  // The written look is saved first, so it is kept even if the portrait cannot be painted right now.
  // An earlier portrait stays in place until a new one has actually been saved.
  const earlier = readLooks(e.dir, e.pictures).heroes[hero.name]?.portrait ?? null;
  const stored = setHeroLook(
    e.dir,
    hero.name,
    { label: args.label, looks: args.looks, portrait: earlier },
    party.map((h) => h.name),
    e.pictures,
  );
  const style = readLooks(e.dir, e.pictures).style;
  const file = portraitFile(hero.name);
  const out = await makePicture(host, e, {
    prompt: `${style} Head-and-shoulders portrait of ${stored.looks}. Plain dark background, face clearly lit.`.slice(0, 2000),
    references: [],
    width: 1024,
    height: 1024,
    file,
    caption: hero.name,
    unique: false,
  });
  if (out.ok) setHeroLook(e.dir, hero.name, { ...stored, portrait: file });
  return out;
}

/** Writes the drawing and its data next to each other, and returns the address the browser uses. */
function saveMap(e: Evening, file: string, data: MapData): string {
  const target = path.join(e.dir, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  // Data first: if the second write fails, the stored data is never behind the drawing.
  fs.writeFileSync(target.replace(/\.svg$/, ".json"), JSON.stringify(data, null, 2));
  fs.writeFileSync(target, renderMapSvg(data));
  e.mapVersion = Math.max(Date.now(), e.mapVersion + 1);
  return `/${file.split("/").map(encodeURIComponent).join("/")}?v=${e.mapVersion}`;
}

export async function drawMap(host: TableHost, e: Evening, raw: unknown): Promise<PictureOutcome> {
  // Moving people on a map is free; drawing whole new maps over and over is a GM stuck in a loop.
  if (e.mapsThisTurn >= MAX_MAPS_PER_TURN) {
    return { ok: false, message: "That is enough new maps for one turn. Change the current map with update_map." };
  }
  e.mapsThisTurn++;
  try {
    const { map, warnings } = sanitizeMap(raw);
    if (map.areas.length === 0) return { ok: false, message: "The map has no rooms or ground on it. Give at least one area inside the map." };
    const at = (host.deps.now ?? (() => new Date()))();
    let file = pictureFileName(`map ${map.title}`, at).replace(/\.jpg$/, ".svg");
    const stem = file.slice(0, -4);
    for (let n = 2; fs.existsSync(path.join(e.dir, file)); n++) file = `${stem}-${n}.svg`;
    const url = saveMap(e, file, map);
    const item: ChatItem = { kind: "picture", id: randomUUID(), url, caption: map.title };
    e.map = { itemId: item.id, file, data: map, caption: map.title };
    host.appendItem(e, item);
    return { ok: true, caption: mapReport(map, warnings) };
  } catch (err) {
    console.error("map failed:", err);
    return { ok: false, message: MAP_FAILED };
  }
}

/** Draws what the heroes carry: the GM's own small drawings, laid out with names and notes. */
export async function drawInventory(host: TableHost, e: Evening, raw: unknown): Promise<PictureOutcome> {
  if (e.mapsThisTurn >= MAX_MAPS_PER_TURN) return { ok: false, message: "That is enough drawings for one turn." };
  e.mapsThisTurn++;
  try {
    const { sheet, warnings } = sanitizeInventory(raw);
    if (sheet.groups.length === 0) return { ok: false, message: "The sheet has nothing on it. Give at least one group with a named item." };
    const at = (host.deps.now ?? (() => new Date()))();
    let file = pictureFileName(`inventory ${sheet.title}`, at).replace(/\.jpg$/, ".svg");
    const stem = file.slice(0, -4);
    for (let n = 2; fs.existsSync(path.join(e.dir, file)); n++) file = `${stem}-${n}.svg`;
    const target = path.join(e.dir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, renderInventorySvg(sheet));
    const url = `/${file.split("/").map(encodeURIComponent).join("/")}`;
    host.appendItem(e, { kind: "picture", id: randomUUID(), url, caption: sheet.title });
    return { ok: true, caption: [sheet.title, ...warnings].join(". ") };
  } catch (err) {
    console.error("inventory failed:", err);
    return { ok: false, message: "The inventory sheet could not be drawn." };
  }
}

/** A scene the GM drew itself from basic shapes. */
export async function drawPicture(host: TableHost, e: Evening, raw: unknown): Promise<PictureOutcome> {
  if (e.mapsThisTurn >= MAX_MAPS_PER_TURN) return { ok: false, message: "That is enough drawings for one turn." };
  e.mapsThisTurn++;
  try {
    const { drawing, warnings } = sanitizeDrawing(raw);
    if (drawing.shapes.length < 3) return { ok: false, message: "The drawing has almost nothing on it. Give it shapes, back to front." };
    const at = (host.deps.now ?? (() => new Date()))();
    let file = pictureFileName(`drawing ${drawing.title}`, at).replace(/\.jpg$/, ".svg");
    const stem = file.slice(0, -4);
    for (let n = 2; fs.existsSync(path.join(e.dir, file)); n++) file = `${stem}-${n}.svg`;
    const target = path.join(e.dir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, renderDrawingSvg(drawing));
    const url = `/${file.split("/").map(encodeURIComponent).join("/")}`;
    host.appendItem(e, { kind: "picture", id: randomUUID(), url, caption: drawing.title });
    return { ok: true, caption: [drawing.title, ...warnings].join(". ") };
  } catch (err) {
    console.error("drawing failed:", err);
    return { ok: false, message: "The picture could not be drawn." };
  }
}

export async function updateMap(host: TableHost, e: Evening, raw: unknown): Promise<PictureOutcome> {
  if (!e.map) return { ok: false, message: "There is no map yet. Draw one first with draw_map." };
  try {
    const { map, warnings } = applyMapUpdate(e.map.data, raw);
    const url = saveMap(e, e.map.file, map);
    const item: ChatItem = { kind: "picture", id: e.map.itemId, url, caption: map.title };
    e.map = { ...e.map, data: map, caption: map.title };
    // Redrawn in place: the same picture in the chat changes, no new one is added.
    if (!e.store.replace(item)) e.store.append(item);
    host.deps.broadcast({ type: "itemUpdate", item });
    return { ok: true, caption: mapReport(map, warnings) };
  } catch (err) {
    console.error("map update failed:", err);
    return { ok: false, message: MAP_FAILED };
  }
}

/** After resuming an evening: the last map in the chat is the current map again. */
export function restoreMap(e: Evening): Evening["map"] {
  const chat = e.store.state?.chat ?? [];
  for (let i = chat.length - 1; i >= 0; i--) {
    const item = chat[i];
    // The saved state is a file anyone could have edited: take nothing in it for granted.
    if (item?.kind !== "picture" || typeof item.url !== "string") continue;
    const address = item.url.split("?")[0];
    if (!address.toLowerCase().endsWith(".svg")) continue;
    try {
      const file = address.split("/").slice(1).map(decodeURIComponent).join("/");
      if (!/^pictures\/[A-Za-z0-9 _.()-]+\/[A-Za-z0-9 _.()-]+\.svg$/.test(file) || file.includes("..")) return null;
      // A drawing without map data beside it is something else (an inventory sheet): look further back.
      if (!fs.existsSync(path.join(e.dir, file.replace(/\.svg$/, ".json")))) continue;
      const data = sanitizeMap(JSON.parse(fs.readFileSync(path.join(e.dir, file.replace(/\.svg$/, ".json")), "utf8"))).map;
      return { itemId: item.id, file, data, caption: item.caption };
    } catch {
      return null;
    }
  }
  return null;
}
