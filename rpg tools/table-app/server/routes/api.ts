import express from "express";
import { isLocalOrigin } from "../origin.ts";
import { addSagaRoutes, type SagaRouteDeps } from "./saga.ts";
import { addSpeechRoutes, type SpeechRouteDeps } from "./speech.ts";

export interface ApiDeps extends SpeechRouteDeps, SagaRouteDeps {
  /** The port the server listens on; known only once it listens. */
  port: () => number;
}

/** Everything under /api: speech, and sagas as files. Only the Table's own page may use it. */
export function apiRouter(deps: ApiDeps): express.Router {
  const api = express.Router();
  api.use((req, res, next) => {
    // Only the Table's own page may use speech.
    // (A guest's request got this far only as the one thing a guest may ask for, from the door's own page: app.ts.)
    if (!res.locals.guest && !isLocalOrigin(req.headers.origin, deps.port())) return void res.status(403).json({ error: "local only" });
    next();
  });
  addSpeechRoutes(api, deps);
  addSagaRoutes(api, deps);
  // A saga file over the limit is answered in plain words, not with the web server's own error page.
  api.use((err: { type?: string; status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.type === "entity.too.large" || err?.status === 413) return void res.status(413).json({ error: "This campaign file is too big to open (over 1 GB)." });
    next(err);
  });
  return api;
}
