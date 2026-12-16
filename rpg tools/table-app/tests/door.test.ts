import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import type { ServerMsg } from "../shared/protocol.ts";
import { AccessKeys, checkPass, forGuest, guestMaySend, ownOrigin, readDoor, whoKnocks, type Door } from "../server/door.ts";

const door: Door = { hostname: "table.example.games", team: "myteam", aud: "a".repeat(64) };
const NOW = 1_800_000_000_000;
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const other = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwks = { keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1" }] };
const keys = () => new AccessKeys("https://keys.test/certs", async () => jwks, () => NOW);

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
function pass(claims: Record<string, unknown> = {}, header: Record<string, unknown> = {}, key: crypto.KeyObject = privateKey): string {
  const head = b64({ alg: "RS256", kid: "k1", typ: "JWT", ...header });
  const body = b64({ iss: "https://myteam.cloudflareaccess.com", aud: [door.aud], email: "Friend@Example.com", exp: NOW / 1000 + 600, iat: NOW / 1000 - 10, nbf: NOW / 1000 - 10, type: "app", ...claims });
  const sig = crypto.sign("RSA-SHA256", Buffer.from(`${head}.${body}`), key).toString("base64url");
  return `${head}.${body}.${sig}`;
}

test("a pass signed by the team's Access for this door names the guest", async () => {
  expect(await checkPass(pass(), door, keys(), NOW)).toBe("friend@example.com");
  expect(await checkPass(pass({ aud: door.aud }), door, keys(), NOW)).toBe("friend@example.com");
});

test("anything else is not a pass", async () => {
  const k = keys();
  expect(await checkPass(undefined, door, k, NOW)).toBeNull();
  expect(await checkPass("not.a.pass", door, k, NOW)).toBeNull();
  // Another application's pass, another team's, one that ran out, one not valid yet, one for a program.
  expect(await checkPass(pass({ aud: ["b".repeat(64)] }), door, k, NOW)).toBeNull();
  expect(await checkPass(pass({ iss: "https://other.cloudflareaccess.com" }), door, k, NOW)).toBeNull();
  expect(await checkPass(pass({ exp: NOW / 1000 - 1 }), door, k, NOW)).toBeNull();
  expect(await checkPass(pass({ exp: undefined }), door, k, NOW)).toBeNull();
  expect(await checkPass(pass({ nbf: NOW / 1000 + 3600 }), door, k, NOW)).toBeNull();
  expect(await checkPass(pass({ email: undefined, common_name: "service" }), door, k, NOW)).toBeNull();
  // Signed by someone else, with a key the team never published, or changed after signing.
  expect(await checkPass(pass({}, {}, other.privateKey), door, k, NOW)).toBeNull();
  expect(await checkPass(pass({}, { kid: "unknown" }), door, k, NOW)).toBeNull();
  const [h, , s] = pass().split(".");
  expect(await checkPass(`${h}.${b64({ iss: "https://myteam.cloudflareaccess.com", aud: [door.aud], email: "evil@example.com", exp: NOW / 1000 + 600 })}.${s}`, door, k, NOW)).toBeNull();
});

test("a pass that names another way of signing is refused, signed or not", async () => {
  const k = keys();
  const body = b64({ iss: "https://myteam.cloudflareaccess.com", aud: [door.aud], email: "evil@example.com", exp: NOW / 1000 + 600 });
  expect(await checkPass(`${b64({ alg: "none", kid: "k1" })}.${body}.`, door, k, NOW)).toBeNull();
  // The public key used as a shared secret.
  const head = b64({ alg: "HS256", kid: "k1" });
  const mac = crypto.createHmac("sha256", publicKey.export({ format: "pem", type: "spki" })).update(`${head}.${body}`).digest("base64url");
  expect(await checkPass(`${head}.${body}.${mac}`, door, k, NOW)).toBeNull();
});

test("new keys are fetched when a pass names one, but not for every made-up pass", async () => {
  let now = NOW;
  let asked = 0;
  let published: unknown = { keys: [] };
  const k = new AccessKeys("https://keys.test/certs", async () => (asked++, published), () => now);
  expect(await checkPass(pass(), door, k, now)).toBeNull();
  published = jwks;
  expect(await checkPass(pass(), door, k, now)).toBeNull();
  expect(asked).toBe(1);
  now += 61_000;
  expect(await checkPass(pass(), door, k, now)).toBe("friend@example.com");
  expect(asked).toBe(2);
  // A fetch that fails keeps the keys already known.
  now += 61_000;
  published = { keys: [] };
  expect(await checkPass(pass({}, { kid: "k2" }), door, k, now)).toBeNull();
  expect(await checkPass(pass(), door, k, now)).toBe("friend@example.com");
});

const noPass = async () => null;
const goodPass = async (token: string | undefined) => (token === "good" ? "friend@example.com" : null);

test("the host is whoever sits at this PC's own page", async () => {
  expect(await whoKnocks({ host: "localhost:4747" }, 4747, door, noPass)).toEqual({ role: "host" });
  expect(await whoKnocks({ host: "127.0.0.1:4747" }, 4747, null, noPass)).toEqual({ role: "host" });
});

test("a request passed along by Cloudflare is never the host, whatever name it is addressed to", async () => {
  for (const extra of [{ "cf-connecting-ip": "203.0.113.5" }, { "x-forwarded-for": "203.0.113.5" }, { "cf-ray": "abc" }, { "cdn-loop": "cloudflare" }, { "cf-access-jwt-assertion": "good" }]) {
    expect(await whoKnocks({ host: "localhost:4747", ...extra }, 4747, door, goodPass)).toBeNull();
  }
});

test("a guest comes to the door's address with a pass; without one, or at any other address, nobody gets in", async () => {
  expect(await whoKnocks({ host: door.hostname, "cf-access-jwt-assertion": "good" }, 4747, door, goodPass)).toEqual({ role: "guest", email: "friend@example.com" });
  expect(await whoKnocks({ host: door.hostname }, 4747, door, goodPass)).toBeNull();
  expect(await whoKnocks({ host: door.hostname, "cf-access-jwt-assertion": "bad" }, 4747, door, goodPass)).toBeNull();
  expect(await whoKnocks({ host: "evil.example", "cf-access-jwt-assertion": "good" }, 4747, door, goodPass)).toBeNull();
  expect(await whoKnocks({}, 4747, door, goodPass)).toBeNull();
  // While the door is shut, a pass opens nothing.
  expect(await whoKnocks({ host: door.hostname, "cf-access-jwt-assertion": "good" }, 4747, null, goodPass)).toBeNull();
});

test("each caller's page has its own address", () => {
  expect(ownOrigin({ role: "host" }, "http://localhost:4747", 4747, door)).toBe(true);
  expect(ownOrigin({ role: "host" }, `https://${door.hostname}`, 4747, door)).toBe(false);
  const guest = { role: "guest", email: "friend@example.com" } as const;
  expect(ownOrigin(guest, `https://${door.hostname}`, 4747, door)).toBe(true);
  expect(ownOrigin(guest, "http://localhost:4747", 4747, door)).toBe(false);
  expect(ownOrigin(guest, "https://evil.example", 4747, door)).toBe(false);
  expect(ownOrigin(guest, undefined, 4747, door)).toBe(false);
});

test("a guest plays in the evening and can ask for nothing else", () => {
  for (const type of ["hello", "sendRound", "roll", "dropRoll", "rollAfter", "tracker", "fightClick"]) expect(guestMaySend(type)).toBe(true);
  for (const type of ["startEvening", "endEvening", "goBack", "stopGm", "quit", "deleteCampaign", "setCampaignLook", "setModel", "setPictureSource", "setVoice", "setScene", "getAccounts", "saveKey", "removeKey", "installAddon", "removeAddon", "welcomeFolder", "welcomeStep", "claudeSignIn", "googleSignIn", "chatgptInstall", "copyLog", "backupNow", "getRulebooks", "chooseBook", "removeBook", "constructor", "toString"]) {
    expect(guestMaySend(type)).toBe(false);
  }
});

test("a guest hears the story and nothing of the host's pages", () => {
  const speech = { status: "ready", reason: "" } as const;
  const campaigns = { type: "campaigns", campaigns: [{ folder: "Secret Saga" }], systems: [{ id: "fate" }], settings: { sendImmediately: true }, speech, pictures: { source: "auto" }, voices: { options: [] }, model: { chosen: "x", options: [] }, strays: { sagas: ["Other"], moveTo: "C:\\Users\\me\\Campaigns" } } as unknown as ServerMsg;
  const told = forGuest(campaigns);
  expect(told).toEqual({ type: "campaigns", campaigns: [], systems: [], settings: { sendImmediately: false }, speech: { status: "off", reason: "The voice plays at the host's table." }, pictures: null, voices: null, model: null });
  expect(JSON.stringify(told)).not.toMatch(/Secret|Users|Other/);
  const evening = forGuest({ type: "evening", saga: "Tonight", chat: [], speech, pictures: { source: "auto" }, voices: { options: [] }, model: { chosen: "x", options: [] } } as unknown as ServerMsg) as Record<string, unknown>;
  expect(evening).toMatchObject({ type: "evening", saga: "Tonight", pictures: null, voices: null, model: null, speech: { status: "off" } });
  const busy: ServerMsg = { type: "busy", busy: true };
  expect(forGuest(busy)).toBe(busy);
  for (const type of ["accounts", "addons", "welcome", "signIn", "logCopied", "backups", "backupDone", "rulebooks", "model", "pictures", "voices", "speech", "say", "you"]) {
    expect(forGuest({ type } as unknown as ServerMsg)).toBeNull();
  }
});

test("the door stays shut without a complete door.json", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "table-door-")), "door.json");
  expect(readDoor(file)).toBeNull();
  fs.writeFileSync(file, JSON.stringify({ hostname: "Table.Example.Games", team: "MyTeam", aud: "A".repeat(64) }));
  expect(readDoor(file)).toEqual(door);
  for (const bad of [{ hostname: "table.example.games", team: "myteam" }, { hostname: "localhost", team: "myteam", aud: "a".repeat(64) }, { hostname: "a.b/c", team: "myteam", aud: "a".repeat(64) }, { hostname: "table.example.games", team: "my.team/x", aud: "a".repeat(64) }, { hostname: "table.example.games", team: "myteam", aud: "short" }]) {
    fs.writeFileSync(file, JSON.stringify(bad));
    expect(readDoor(file)).toBeNull();
  }
  fs.writeFileSync(file, "{ broken");
  expect(readDoor(file)).toBeNull();
});
