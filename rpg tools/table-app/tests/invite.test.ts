import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vitest";
import type { InviteInfo } from "../shared/protocol.ts";
import { ownOrigin, guestMaySend, forGuest } from "../server/door.ts";
import { Invite, OWN_SETTINGS, guestNameFrom, newEnough, readEmails, tunnelAddress } from "../server/invite.ts";

const fake = path.resolve(import.meta.dirname, "fixtures", "fake-cloudflared.mjs");
const until = async (ok: () => boolean, ms = 5000) => {
  const end = Date.now() + ms;
  while (!ok() && Date.now() < end) await new Promise((r) => setTimeout(r, 25));
  return ok();
};
let invite: Invite | null = null;
const settingsFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "table-invite-settings-")), "data", "invite-tunnel.yml");
afterEach(() => {
  invite?.stop();
  invite = null;
  for (const name of ["FAKE_TUNNEL_LOG", "FAKE_TUNNEL_EXIT", "FAKE_TUNNEL_VERSION", "FAKE_TUNNEL_ADDRESS"]) delete process.env[name];
});
const make = (over: { find?: () => string | null; remembered?: string[] } = {}) => {
  const seen: InviteInfo[] = [];
  const state = { closed: 0, remembered: over.remembered ?? [], said: [] as string[] };
  invite = new Invite({
    port: () => 4747,
    settingsFile: () => settingsFile,
    remembered: () => state.remembered,
    remember: (emails) => (state.remembered = emails),
    onChange: (info) => seen.push(info),
    onClosed: () => state.closed++,
    find: over.find ?? (() => fake),
    say: (line) => state.said.push(line),
  });
  return { invite, seen, state };
};

test("friends' addresses are read as typed, and only plain addresses are taken", () => {
  expect(readEmails(" Anna@Example.com\nben@example.com, anna@example.com;  ")).toEqual({ emails: ["anna@example.com", "ben@example.com"], bad: [] });
  // Nothing that would let in many people, and nothing cloudflared could read as an option.
  expect(readEmails("*@gmail.com --url=http://evil anna@ @example.com a@b").bad).toEqual(["*@gmail.com", "--url=http://evil", "anna@", "@example.com", "a@b"]);
  expect(readEmails("").emails).toEqual([]);
});

test("the tunnel program must be new enough to check addresses", () => {
  expect(newEnough("cloudflared version 2026.9.2 (built 2026-09-20)")).toBe(true);
  expect(newEnough("cloudflared version 2026.12.0")).toBe(true);
  expect(newEnough("cloudflared version 2027.1.0")).toBe(true);
  expect(newEnough("cloudflared version 2026.9.1")).toBe(false);
  expect(newEnough("cloudflared version 2025.11.1")).toBe(false);
  expect(newEnough("no idea")).toBe(false);
});

test("the address is read from what the tunnel program says, and a guest's name is tidied", () => {
  expect(tunnelAddress("INF |  https://calm-river-toast.trycloudflare.com   |")).toBe("calm-river-toast.trycloudflare.com");
  expect(tunnelAddress("INF Requesting new quick Tunnel on trycloudflare.com...")).toBeNull();
  expect(tunnelAddress("https://evil.example/trycloudflare.com")).toBeNull();
  expect(guestNameFrom("  Anna   Maria ")).toBe("Anna Maria");
  expect(guestNameFrom("<b>ben</b>@example.com")).toBe("bbenbexample.com");
  expect(guestNameFrom("x".repeat(60))).toHaveLength(24);
  expect(guestNameFrom("  @@ ")).toBeNull();
  expect(guestNameFrom(7)).toBeNull();
});

test("an invitation opens for the listed friends only, gives the link, and ends when asked", async () => {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "table-invite-")), "calls.txt");
  process.env.FAKE_TUNNEL_LOG = log;
  const { invite, seen, state } = make();
  expect(invite.info()).toEqual({ status: "off", installed: true, emails: [] });
  expect(invite.hostname).toBeNull();
  await invite.start("anna@example.com\nben@example.com");
  expect(await until(() => invite.info().status === "on")).toBe(true);
  expect(invite.hostname).toBe("calm-river-toast.trycloudflare.com");
  expect(invite.info()).toEqual({ status: "on", installed: true, emails: ["anna@example.com", "ben@example.com"], link: "https://calm-river-toast.trycloudflare.com/" });
  // Its own settings file, so a PC's .cloudflared\config.yml (another tunnel's rules) is never read.
  expect(fs.readFileSync(log, "utf8")).toBe(`tunnel --config ${settingsFile} --no-autoupdate --url http://127.0.0.1:4747 --allowed-mail anna@example.com --allowed-mail ben@example.com\n`);
  expect(fs.readFileSync(settingsFile, "utf8")).toBe(OWN_SETTINGS);
  expect(OWN_SETTINGS).not.toMatch(/^(tunnel|ingress|credentials-file|url):/m);
  expect(state.remembered).toEqual(["anna@example.com", "ben@example.com"]);
  expect(seen.map((i) => i.status)).toEqual(["starting", "on"]);
  // The line in the Table's window says how many, not who.
  expect(state.said.join()).not.toContain("@");
  invite.stop();
  expect(invite.hostname).toBeNull();
  expect(invite.info().status).toBe("off");
  expect(invite.info().link).toBeUndefined();
  // Its guests are shown out, once.
  expect(state.closed).toBe(1);
});

test("no invitation without an address, with a wrong one, without the program, or with an old program", async () => {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "table-invite-")), "calls.txt");
  process.env.FAKE_TUNNEL_LOG = log;
  const a = make();
  await a.invite.start("  ");
  expect(a.invite.info()).toMatchObject({ status: "failed", problem: expect.stringContaining("at least one") });
  await a.invite.start("anna@example.com *@gmail.com");
  expect(a.invite.info()).toMatchObject({ status: "failed", problem: "Not an email address: *@gmail.com" });
  process.env.FAKE_TUNNEL_VERSION = "2026.8.0";
  await a.invite.start("anna@example.com");
  expect(a.invite.info()).toMatchObject({ status: "failed", problem: expect.stringContaining("too old") });
  a.invite.stop();
  const b = make({ find: () => null });
  expect(b.invite.info().installed).toBe(false);
  await b.invite.start("anna@example.com");
  expect(b.invite.info()).toMatchObject({ status: "failed", problem: expect.stringContaining("not installed") });
  // The tunnel program was never started as a tunnel.
  expect(fs.existsSync(log)).toBe(false);
});

test("a tunnel that ends by itself closes the invitation and shows its guests out", async () => {
  const { invite, state } = make({ remembered: ["anna@example.com"] });
  expect(invite.info().emails).toEqual(["anna@example.com"]);
  await invite.start("anna@example.com");
  expect(await until(() => invite.info().status === "on")).toBe(true);
  // (Its program is ended from outside, as a crash would.)
  (invite as unknown as { child: { kill: () => void } }).child.kill();
  expect(await until(() => invite.info().status === "failed")).toBe(true);
  expect(invite.hostname).toBeNull();
  expect(invite.info().problem).toContain("ended by itself");
  expect(state.closed).toBe(1);
});

test("an invited guest's page must be the invitation's own, and the host's invitation is not a guest's to hear or ask", () => {
  const guest = { role: "guest", email: null, host: "calm-river-toast.trycloudflare.com" } as const;
  expect(ownOrigin(guest, "https://calm-river-toast.trycloudflare.com", 4747, null)).toBe(true);
  expect(ownOrigin(guest, "https://other-words-here.trycloudflare.com", 4747, null)).toBe(false);
  expect(ownOrigin(guest, "http://localhost:4747", 4747, null)).toBe(false);
  expect(guestMaySend("name")).toBe(true);
  expect(guestMaySend("invite")).toBe(false);
  expect(forGuest({ type: "invite", invite: null })).toBeNull();
});
