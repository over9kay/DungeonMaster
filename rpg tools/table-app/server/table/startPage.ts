// What the start page shows and does: the games this Table has a pack for, the list of campaigns, sagas lying in
// the wrong place, deleting a campaign and choosing its look.
import fs from "node:fs";
import path from "node:path";
import type { CampaignInfo, StraySagas, SystemInfo } from "../../shared/protocol.ts";
import { listCampaigns, setAsideCampaign } from "../saga/campaigns.ts";
import { setCampaignLook } from "../systems/campaignFile.ts";
import { DEFAULT_LOOK, isLook } from "../../shared/looks.ts";
import { loadPacks, packFor, type Pack, type PackState } from "../systems/registry.ts";
import type { Evening } from "./evening.ts";
import { historyDir, type GoBackHost } from "./goBack.ts";
import type { TableDeps } from "../table.ts";

/** A name cut to what a badge holds: whole words while they fit. */
function shortName(name: string): string {
  let kept = "";
  for (const word of name.split(" ")) {
    if (!kept) kept = word.slice(0, 16);
    else if (`${kept} ${word}`.length <= 16) kept = `${kept} ${word}`;
    else break;
  }
  return kept;
}

/** A game as the start page shows it. A pack that says nothing of its look has the torchlit one and its name as its badge. */
export function gameInfo(pack: Pack): Extract<SystemInfo, { problem?: undefined }> {
  const { system } = pack;
  return {
    id: pack.id,
    name: system.name,
    campaign: system.words.campaign,
    character: system.words.character,
    characters: system.words.characters,
    look: system.look?.theme ?? DEFAULT_LOOK,
    badge: system.look?.badge ?? shortName(system.name),
    ...(system.look ? { about: system.look.about, dice: system.look.dice } : {}),
    box: system.sheet.trackers.flatMap((t) => ("onBox" in t && t.onBox && t.short ? [t.short] : [])),
    version: system.version,
  };
}

/** The campaigns folder may not exist yet (during the welcome) or be on a drive that is gone. */
export function campaignsOrNone(deps: TableDeps): CampaignInfo[] {
  try {
    // Each campaign with its game's name, or with the reason it cannot be played (its pack is missing or has a mistake).
    const packs = new Map<string, PackState>();
    return listCampaigns(deps.root).map((c) => {
      if (c.problem || !c.system) return c;
      const state = packs.get(c.system) ?? packFor(deps.systemsDir, c.system);
      packs.set(c.system, state);
      return state.ok ? { ...c, systemName: state.pack.system.name } : { ...c, problem: state.problem };
    });
  } catch {
    return [];
  }
}

/** The games this Table has a pack for; one with a mistake is listed with what is wrong, so the start page can say so. */
export function systems(deps: TableDeps): SystemInfo[] {
  return [...loadPacks(deps.systemsDir).values()].map((state) =>
    state.ok ? gameInfo(state.pack) : { id: state.id, problem: state.problem },
  );
}

/** Sagas lying directly in the working folder while the sagas have a folder of their own: the Table does not list them there. */
export function straySagas(deps: TableDeps): string[] {
  const work = deps.workFolder;
  if (!work || path.resolve(work) === path.resolve(deps.root)) return [];
  try {
    return listCampaigns(work).map((c) => c.folder);
  } catch {
    return [];
  }
}

/** The stray sagas as the start page is told of them: nothing when there are none. */
export function strays(deps: TableDeps, listed: string[]): { strays?: StraySagas } {
  const sagas = straySagas(deps);
  if (!sagas.length) return {};
  const names = new Set(listed.map((name) => name.toLowerCase()));
  const taken = sagas.filter((name) => names.has(name.toLowerCase()));
  return { strays: { sagas, moveTo: deps.root, ...(taken.length ? { taken } : {}) } };
}

/** Deletes a campaign: its whole folder is moved out of the way, so a mistake can be undone. */
export async function deleteCampaign(host: GoBackHost, e: Evening | null, folder: unknown): Promise<void> {
  // Only a folder the Table itself lists as a campaign, named exactly, never a path.
  const known = listCampaigns(host.deps.root).find((c) => c.folder === folder);
  if (!known) return host.refuse("That campaign was not found, so nothing was deleted.");
  if (e?.folder === known.folder) return host.refuse("Leave the table before deleting the campaign you are playing.");
  try {
    // By default the folder is moved into deletedDir, and never lost.
    if (host.deps.trash) await host.deps.trash(path.join(host.deps.root, known.folder));
    else setAsideCampaign(host.deps.root, known.folder, host.deps.deletedDir, (host.deps.now ?? (() => new Date()))());
    // The copies kept for going back belong to the campaign that is gone.
    fs.rmSync(historyDir(host.deps, known.folder), { recursive: true, force: true });
  } catch (err) {
    console.error("delete failed:", err);
    return host.refuse(`Could not delete "${known.folder}". Nothing was removed. Is one of its files open in another program?`);
  }
  host.deps.broadcast(host.snapshot());
}

/** A campaign chooses a look of its own, or (null) takes its game's again. Written into its campaign.json; nothing else of it changes. */
export function chooseLook(host: GoBackHost, e: Evening | null, folder: unknown, look: unknown): void {
  if (look !== null && !isLook(look)) return host.refuse("This Table does not have that look.");
  // Only a folder the Table itself lists as a campaign, named exactly, never a path.
  const known = listCampaigns(host.deps.root).find((c) => c.folder === folder);
  if (!known) return host.refuse("That campaign was not found, so its look stays as it is.");
  if (!setCampaignLook(path.join(host.deps.root, known.folder), look)) return host.refuse(`Could not keep the look of "${known.folder}". Its campaign.json could not be read or written.`);
  if (e && e.folder === known.folder) {
    e.look = look ?? e.gameLook;
    e.ownLook = look !== null;
    host.deps.broadcast({ type: "look", look: e.look, own: e.ownLook });
  } else if (!e) host.deps.broadcast(host.snapshot());
}
