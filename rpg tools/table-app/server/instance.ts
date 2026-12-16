import { createHash } from "node:crypto";
import type http from "node:http";
import net from "node:net";
import { fullPath } from "./pathRules.ts";

/** Thrown when another Table is already running on this PC. */
export class AlreadyRunning extends Error {}

/** The name of the pipe that marks a running Table for this data folder. */
export function instancePipe(appData: string): string {
  const id = createHash("sha1").update(fullPath(appData).toLowerCase()).digest("hex").slice(0, 16);
  return `\\\\.\\pipe\\lemuria-table-${id}`;
}

/**
 * Only one Table may run at a time, in a window or in the browser: two would write the same
 * campaign files. A running Table holds a named pipe, which Windows frees the moment the
 * Table ends, however it ends, so a crash can never lock the Table out.
 * Resolves to a release function, or to null when another Table holds the pipe.
 */
export function acquireInstance(pipe: string): Promise<(() => void) | null> {
  return new Promise((resolve, reject) => {
    const holder = net.createServer((socket) => socket.end());
    holder.once("error", (e: NodeJS.ErrnoException) => (e.code === "EADDRINUSE" ? resolve(null) : reject(e)));
    holder.listen(pipe, () => {
      holder.unref();
      resolve(() => holder.close());
    });
  });
}

/** Listens on this PC only, on the preferred port, or on any free port when that one is taken. Returns the port. */
export function listenOnPort(server: http.Server, preferred: number): Promise<number> {
  const attempt = (port: number) =>
    new Promise<number>((resolve, reject) => {
      const onError = (e: Error) => {
        server.off("listening", onListening);
        reject(e);
      };
      const onListening = () => {
        server.off("error", onError);
        resolve((server.address() as { port: number }).port);
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, "127.0.0.1");
    });
  return attempt(preferred).catch((e: NodeJS.ErrnoException) => {
    if (e.code !== "EADDRINUSE") throw e;
    console.log(`Port ${preferred} is in use by another program, so the Table uses a different one.`);
    return attempt(0);
  });
}
