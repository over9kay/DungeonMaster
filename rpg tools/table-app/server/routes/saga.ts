import fs from "node:fs";
import path from "node:path";
import express from "express";
import type { ServerMsg } from "../../shared/protocol.ts";
import { listCampaigns } from "../saga/campaigns.ts";
import type { AppPaths } from "../paths.ts";
import { exportSaga, importSaga } from "../saga/sagaTransfer.ts";
import { ZipError } from "../saga/sagaZip.ts";
import type { Table } from "../table.ts";
import type { Welcome } from "../saga/welcome.ts";

export interface SagaRouteDeps {
  /** An object, because the welcome may still change `paths.campaigns`. */
  paths: AppPaths;
  welcome: Welcome;
  table: Table;
  broadcast: (msg: ServerMsg) => void;
}

/** A saga as one file, to carry to another PC (and to bring one in): /api/export-saga and /api/import-saga. */
export function addSagaRoutes(api: express.Router, deps: SagaRouteDeps): void {
  const { paths, welcome, table, broadcast } = deps;
  api.post("/export-saga", express.json({ limit: "10kb" }), (req, res) => {
    // Until the welcome has settled the campaigns folder, there is no saga to pack.
    if (welcome.active) return void res.status(409).json({ error: "Finish the welcome first." });
    const folder = req.body?.folder;
    const root = paths.campaigns;
    if (typeof folder !== "string" || !listCampaigns(root).some((c) => c.folder === folder)) {
      return void res.status(404).json({ error: "That campaign was not found." });
    }
    try {
      const { fileName, data } = exportSaga(root, folder, new Date(), path.join(paths.skillBackup, "systems"));
      console.log(`Saga "${folder}" was packed into one file (${Math.round(data.length / 1024)} KB).`);
      // encodeURIComponent leaves '()*! as they are; in a file name header they must be encoded too.
      const encoded = encodeURIComponent(fileName).replace(/['()*!]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
      res.set({ "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename*=UTF-8''${encoded}` }).send(data);
    } catch (err) {
      console.error("Could not pack the saga:", err);
      res.status(500).json({ error: err instanceof ZipError ? err.message : "The campaign could not be packed into a file." });
    }
  });
  api.post("/import-saga", express.raw({ type: () => true, limit: "1gb" }), (req, res) => {
    const mode = req.query.mode;
    const body = req.body;
    if (mode !== "ask" && mode !== "replace" && mode !== "keepBoth") return void res.status(400).json({ error: "bad request" });
    // A saga must never land in a folder the welcome has not settled yet.
    if (welcome.active) return void res.json({ status: "refused", reason: "Finish the welcome first, then bring the campaign in." });
    if (!Buffer.isBuffer(body) || body.length === 0) {
      return void res.json({ status: "refused", reason: "This file is empty, so it is not a campaign. Copy it onto the USB stick again." });
    }
    try {
      const result = importSaga({
        root: paths.campaigns,
        deletedDir: paths.deletedCampaigns,
        data: body,
        mode,
        playing: table.campaignDir ? path.basename(table.campaignDir) : null,
        // The packs this Table plays: a campaign of a game it does not have is refused with a plain sentence.
        systemsDir: path.join(paths.skillBackup, "systems"),
      });
      if (result.status === "done") {
        console.log(`A saga was brought in from a file as "${result.folder}"${result.replaced ? " (the old one is in deleted campaigns)" : ""}.`);
        // The undo copies belonged to the saga that was replaced, as when a saga is deleted.
        if (result.replaced) fs.rmSync(path.join(paths.undoHistory, result.replaced), { recursive: true, force: true });
        broadcast(table.snapshot());
      } else if (result.status === "exists") {
        console.log(`A saga file was not brought in yet: "${result.saga}" is already here.`);
      } else {
        console.log(`A saga file was not brought in: ${result.reason}`);
      }
      res.json(result);
    } catch (err) {
      console.error("Could not bring in the saga:", err);
      res.status(500).json({ error: "The campaign could not be imported." });
    }
  });
}
