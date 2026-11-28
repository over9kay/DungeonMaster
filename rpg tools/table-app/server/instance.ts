import fs from "node:fs";
import type http from "node:http";
import path from "node:path";

/** True when a process with this id is running. */
export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    // EPERM: it exists but belongs to someone else.
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

/**
 * Only one Table may run at a time, in a window or in the browser: two would write the same
 * campaign files. The lock is a file holding the running Table's process id.
 */
export function acquireLock(file: string, pid: number = process.pid, alive: (pid: number) => boolean = processAlive): boolean {
  try {
    const held = Number.parseInt(fs.readFileSync(file, "utf8").trim(), 10);
    if (Number.isInteger(held) && held > 0 && held !== pid && alive(held)) return false;
  } catch {
    // no lock yet
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${pid}\n`);
  return true;
}

/** Removes the lock, if it is ours. */
export function releaseLock(file: string, pid: number = process.pid): void {
  try {
    if (Number.parseInt(fs.readFileSync(file, "utf8").trim(), 10) === pid) fs.rmSync(file, { force: true });
  } catch {
    // already gone
  }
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
