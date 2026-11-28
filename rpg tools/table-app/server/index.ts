// The Table in the browser, started by "Start the Table.cmd" (npm start). The window version is electron/main.ts.
import { spawn } from "node:child_process";
import fs from "node:fs";
import { AlreadyRunning, startTable, type RunningTable } from "./app.ts";

let running: RunningTable | null = null;

async function stopAndExit(): Promise<never> {
  await running?.shutdown().catch((e) => console.error("Could not stop cleanly:", e));
  process.exit(0);
}

try {
  running = await startTable({
    onQuit: () => {
      // Tells the launcher window that this was Quit, so it closes instead of waiting for a key.
      try {
        fs.writeFileSync(running!.paths.quitFlag, "quit\n");
      } catch {
        // the black window then simply stays open
      }
      void stopAndExit();
    },
  });
} catch (e) {
  if (e instanceof AlreadyRunning) {
    console.error("The Table is already running on this PC (in another window or browser tab). Close that one first.");
  } else {
    console.error("The Table could not start:", e);
  }
  process.exit(1);
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => void stopAndExit());

console.log("Close this window to stop the Table.");
if (!process.argv.includes("--no-open")) {
  spawn("cmd", ["/c", "start", "", running.url], { detached: true, stdio: "ignore" }).unref();
}
