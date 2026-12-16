// A stand-in for cloudflared in the tests: notes how it was called, says it connected, and stays until ended.
// FAKE_TUNNEL_LOG names the file its calls are appended to; FAKE_TUNNEL_EXIT=1 makes it end at once instead.
// Asked for its version it says FAKE_TUNNEL_VERSION (a new one unless set). Started as a Quick Tunnel (--url) it
// says the address it was given: FAKE_TUNNEL_ADDRESS, or a made-up one.
import fs from "node:fs";
const args = process.argv.slice(2);
if (args[0] === "--version") {
  console.log(`cloudflared version ${process.env.FAKE_TUNNEL_VERSION ?? "2026.12.0"} (built 2026-12-01-1200 UTC)`);
  process.exit(0);
}
if (process.env.FAKE_TUNNEL_LOG) fs.appendFileSync(process.env.FAKE_TUNNEL_LOG, args.join(" ") + "\n");
if (process.env.FAKE_TUNNEL_EXIT === "1") process.exit(3);
if (args.includes("--url")) {
  process.stderr.write("INF Requesting new quick Tunnel on trycloudflare.com...\n");
  process.stderr.write(`INF |  https://${process.env.FAKE_TUNNEL_ADDRESS ?? "calm-river-toast.trycloudflare.com"}  |\n`);
}
process.stderr.write("INF Registered tunnel connection connIndex=0\n");
setInterval(() => {}, 1000);
