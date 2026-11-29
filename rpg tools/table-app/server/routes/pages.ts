import fs from "node:fs";
import path from "node:path";
import express from "express";
import { resolvePicture } from "../pictures/files.ts";
import type { Table } from "../table.ts";

export interface PageRouteDeps {
  table: Table;
  /** The program folder; the built window is in its dist folder. */
  program: string;
}

/** The running campaign's pictures, and the window's own files. */
export function addPageRoutes(app: express.Express, deps: PageRouteDeps): void {
  const { table, program } = deps;
  // Pictures of the running campaign only, and only picture files.
  app.get(/^\/pictures(\/.*)$/, (req, res) => {
    const dir = table.campaignDir;
    const file = dir ? resolvePicture(dir, req.path.slice("/pictures".length)) : null;
    if (!file || !fs.existsSync(file)) return void res.status(404).end();
    // Maps are SVG. They are only ever shown as pictures; the sandbox makes sure one opened by
    // itself in a tab could not run anything either.
    res.set({ "Cache-Control": "private, max-age=3600", "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'", "X-Content-Type-Options": "nosniff" }).sendFile(file);
  });

  const dist = path.join(program, "dist");
  app.use(express.static(dist));
  app.get("/", (_req, res) => {
    res.status(404).type("text/plain").send("The window has not been built yet. Run: npm run build");
  });
}
