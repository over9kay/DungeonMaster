// A stand-in for cloudflared in the tests: notes how it was called, says it connected, and stays until ended.
// FAKE_TUNNEL_LOG names the file its calls are appended to; FAKE_TUNNEL_EXIT=1 makes it end at once instead.
import fs from "node:fs";
if (process.env.FAKE_TUNNEL_LOG) fs.appendFileSync(process.env.FAKE_TUNNEL_LOG, process.argv.slice(2).join(" ") + "\n");
if (process.env.FAKE_TUNNEL_EXIT === "1") process.exit(3);
process.stderr.write("INF Registered tunnel connection connIndex=0\n");
setInterval(() => {}, 1000);
