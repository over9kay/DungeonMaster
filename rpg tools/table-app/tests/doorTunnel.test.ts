import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vitest";
import { findCloudflared, runTunnel, type DoorTunnel } from "../server/doorTunnel.ts";
import { readDoor } from "../server/door.ts";

const fake = path.resolve(import.meta.dirname, "fixtures", "fake-cloudflared.mjs");
const until = async (ok: () => boolean, ms = 5000) => {
  const end = Date.now() + ms;
  while (!ok() && Date.now() < end) await new Promise((r) => setTimeout(r, 25));
  return ok();
};
let tunnel: DoorTunnel | null = null;
afterEach(() => {
  tunnel?.stop();
  tunnel = null;
  delete process.env.FAKE_TUNNEL_LOG;
  delete process.env.FAKE_TUNNEL_EXIT;
});

test("cloudflared is found where it was named, or on the PATH", () => {
  // The PC's own kind of paths: a Windows temp folder cannot be read as a Linux PATH, nor the other way round.
  const win = process.platform === "win32";
  const program = win ? "cloudflared.exe" : "cloudflared";
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "table-cf-"));
  const nowhere = path.join(dir, "nowhere");
  // On Windows the PATH the PC has stored is read as well, and a real cloudflared may be installed there.
  if (!win) expect(findCloudflared({ PATH: dir }, win)).toBeNull();
  fs.writeFileSync(path.join(dir, program), "");
  expect(findCloudflared({ PATH: [nowhere, dir].join(path.delimiter) }, win)).toBe(path.join(dir, program));
  expect(findCloudflared({ LEMURIA_CLOUDFLARED: fake, PATH: "" }, win)).toBe(fake);
  // A named program that is not there is not replaced by another one.
  expect(findCloudflared({ LEMURIA_CLOUDFLARED: path.join(dir, "missing"), PATH: dir }, win)).toBeNull();
});

test("the tunnel runs under its name, says when it is connected, and ends with the Table", async () => {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "table-tunnel-")), "calls.txt");
  process.env.FAKE_TUNNEL_LOG = log;
  const said: string[] = [];
  tunnel = runTunnel({ name: "the-table", program: fake, say: (line) => said.push(line) });
  expect(await until(() => said.length > 0)).toBe(true);
  expect(said).toEqual(["The tunnel is connected: friends can reach the door now."]);
  expect(fs.readFileSync(log, "utf8")).toBe("tunnel --no-autoupdate run the-table\n");
  tunnel.stop();
  tunnel.stop();
  await new Promise((r) => setTimeout(r, 300));
  // Ended on purpose: nothing is said, and it is not started again.
  expect(said).toHaveLength(1);
  expect(fs.readFileSync(log, "utf8").trim().split("\n")).toHaveLength(1);
});

test("a tunnel that ends by itself is started again after a pause", async () => {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "table-tunnel-")), "calls.txt");
  process.env.FAKE_TUNNEL_LOG = log;
  process.env.FAKE_TUNNEL_EXIT = "1";
  const said: string[] = [];
  tunnel = runTunnel({ name: "the-table", program: fake, say: (line) => said.push(line), retryMs: 100 });
  const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\n").length : 0);
  expect(await until(() => calls() >= 2)).toBe(true);
  expect(said[0]).toMatch(/^The tunnel ended by itself \(code 3\)/);
});

test("door.json may name the tunnel the Table runs", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "table-door-")), "door.json");
  const base = { hostname: "table.example.games", team: "myteam", aud: "a".repeat(64) };
  fs.writeFileSync(file, JSON.stringify(base));
  expect(readDoor(file)?.tunnel).toBeUndefined();
  fs.writeFileSync(file, JSON.stringify({ ...base, tunnel: "the-table" }));
  expect(readDoor(file)?.tunnel).toBe("the-table");
  // A name that could be read as an option of cloudflared is no name.
  for (const tunnel of ["--config=x", "a b", "", 7]) {
    fs.writeFileSync(file, JSON.stringify({ ...base, tunnel }));
    expect(readDoor(file)).toEqual(base);
  }
});
