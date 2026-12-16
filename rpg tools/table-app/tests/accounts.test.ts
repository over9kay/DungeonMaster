import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { Accounts, checkClaude, cleanKey } from "../server/accounts.ts";
import { readAzureKey } from "../server/voice/azureVoice.ts";
import { writeEnv } from "../server/envFile.ts";
import { readKey } from "../server/pictures/cloudflare.ts";

const ACCOUNT = "0123456789abcdef0123456789abcdef";
const TOKEN = "tok_ABCDEFGHIJKLMNOPQRSTUVWXYZ-123456";
const AZ = "A1b2C3d4E5f6A1b2C3d4E5f6A1b2C3d4";

let dir: string;
let cf: string;
let az: string;
let changed: string[];
let fetched: { url: string; headers: any }[];
let status: number;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "accounts-"));
  cf = path.join(dir, "cloudflare.env");
  az = path.join(dir, "azure.env");
  changed = [];
  fetched = [];
  status = 200;
});

function make() {
  return new Accounts({
    cloudflareFile: cf,
    azureFile: az,
    claude: async () => ({ state: "ok", detail: "Signed in." }),
    chatgpt: async () => ({ state: "ok", detail: "Signed in." }),
    azureUsage: () => ({ used: 1200, limit: 450000 }),
    thisPc: () => ({ pictures: true, speech: true }),
    onChange: (s) => void changed.push(s),
    fetch: (async (url: string, init: any) => {
      fetched.push({ url: String(url), headers: init?.headers });
      return new Response("[]", { status });
    }) as any,
  });
}

test("a key file keeps its explanations and other lines when a key is set", () => {
  fs.writeFileSync(cf, "# How to get a key: see the README\r\nCLOUDFLARE_ACCOUNT_ID=\r\nCLOUDFLARE_API_TOKEN=old\r\nOTHER=1\r\n");
  writeEnv(cf, { CLOUDFLARE_ACCOUNT_ID: ACCOUNT, CLOUDFLARE_API_TOKEN: TOKEN });
  expect(fs.readFileSync(cf, "utf8")).toBe(`# How to get a key: see the README\nCLOUDFLARE_ACCOUNT_ID=${ACCOUNT}\nCLOUDFLARE_API_TOKEN=${TOKEN}\nOTHER=1\n`);
  expect(readKey(cf)).toEqual({ accountId: ACCOUNT, token: TOKEN });
  expect(fs.existsSync(`${cf}.tmp`)).toBe(false);
});

test("what is typed is checked before anything is stored", () => {
  expect(cleanKey({ type: "saveKey", service: "cloudflare", accountId: ` ${ACCOUNT.toUpperCase()} `, token: ` ${TOKEN}\n` })).toEqual({
    values: { CLOUDFLARE_ACCOUNT_ID: ACCOUNT, CLOUDFLARE_API_TOKEN: TOKEN },
  });
  expect(cleanKey({ type: "saveKey", service: "azure", key: AZ, region: "West Europe" })).toEqual({ values: { AZURE_SPEECH_KEY: AZ, AZURE_SPEECH_REGION: "westeurope" } });
  for (const bad of [
    { type: "saveKey", service: "cloudflare", accountId: "short", token: TOKEN },
    { type: "saveKey", service: "cloudflare", accountId: ACCOUNT, token: `${TOKEN}\nOTHER=1` },
    { type: "saveKey", service: "cloudflare", accountId: ACCOUNT, token: "has spaces in the middle of it" },
    { type: "saveKey", service: "azure", key: `${AZ}"`, region: "westeurope" },
    { type: "saveKey", service: "azure", key: AZ, region: "evil.example.com/" },
    { type: "saveKey", service: "openai", key: AZ },
    { type: "saveKey", service: "azure" },
  ]) {
    expect(cleanKey(bad as any)).toHaveProperty("problem");
  }
});

test("a stored key is checked, announced, and never sent back", async () => {
  const accounts = make();
  const info = await accounts.save({ type: "saveKey", service: "cloudflare", accountId: ACCOUNT, token: TOKEN });
  expect(readKey(cf)).toEqual({ accountId: ACCOUNT, token: TOKEN });
  expect(changed).toEqual(["cloudflare"]);
  expect(info.cloudflare.state).toBe("ok");
  expect(info.said).toEqual({ ok: true, text: "The Cloudflare key works and is stored." });
  expect(fetched.some((f) => f.url.includes(`/accounts/${ACCOUNT}/ai/models/search`) && f.headers.Authorization === `Bearer ${TOKEN}`)).toBe(true);
  expect(JSON.stringify(info)).not.toContain(TOKEN);
  expect(JSON.stringify(info)).not.toContain(ACCOUNT);

  const azure = await accounts.save({ type: "saveKey", service: "azure", key: AZ, region: "westeurope" });
  expect(readAzureKey(az)).toEqual({ key: AZ, region: "westeurope" });
  expect(azure.azure).toMatchObject({ state: "ok", used: 1200, limit: 450000 });
  expect(azure.azure.detail).toContain("1,200 of 450,000");
  expect(JSON.stringify(azure)).not.toContain(AZ);
});

test("a key the service refuses is not stored, and the key that worked before stays", async () => {
  fs.writeFileSync(az, "AZURE_SPEECH_KEY=OLDKEYOLDKEYOLDKEYOLDKEY\nAZURE_SPEECH_REGION=northeurope\n");
  status = 401;
  const info = await make().save({ type: "saveKey", service: "azure", key: AZ, region: "westeurope" });
  expect(info.said?.ok).toBe(false);
  expect(info.said?.text).toContain("not stored");
  expect(readAzureKey(az)).toEqual({ key: "OLDKEYOLDKEYOLDKEYOLDKEY", region: "northeurope" });
  expect(changed).toEqual([]);
});

test("a key that cannot be checked right now is not stored either", async () => {
  status = 503;
  const info = await make().save({ type: "saveKey", service: "cloudflare", accountId: ACCOUNT, token: TOKEN });
  expect(readKey(cf)).toBeNull();
  expect(fs.existsSync(cf)).toBe(false);
  expect(info.said).toMatchObject({ ok: false });
  expect(info.said?.text).toContain("not stored");
  expect(changed).toEqual([]);
});

test("a sign-in check that fails does not break the page", async () => {
  const accounts = new Accounts({
    cloudflareFile: cf,
    azureFile: az,
    claude: async () => {
      throw new Error("boom");
    },
    chatgpt: async () => ({ state: "ok", detail: "Signed in." }),
    azureUsage: () => ({ used: 0, limit: 450000 }),
    thisPc: () => ({ pictures: false, speech: false }),
  });
  expect((await accounts.info()).claude).toEqual({ state: "unknown", detail: "Claude did not answer." });
});

test("the Google line keeps what is left of the plan; a Google check that fails does not break the page", async () => {
  const allowance = [{ window: "week", left: 98, resets: "2026-12-21T11:09:00.000Z" }];
  const page = (google: () => Promise<any>) =>
    new Accounts({
      cloudflareFile: cf,
      azureFile: az,
      claude: async () => ({ state: "ok", detail: "Signed in." }),
      google,
      chatgpt: async () => ({ state: "ok", detail: "Signed in." }),
      azureUsage: () => ({ used: 0, limit: 450000 }),
      thisPc: () => ({ pictures: false, speech: false }),
    });
  expect((await page(async () => ({ state: "ok", detail: "Signed in.", installed: true, allowance })).info()).google).toEqual({ state: "ok", detail: "Signed in.", installed: true, allowance });
  const broken = await page(async () => {
    throw new Error("boom");
  }).info();
  expect(broken.google).toEqual({ installed: true, state: "unknown", detail: "Google's Antigravity CLI did not answer." });
});

test("the ChatGPT line says whether Codex is installed and keeps what is left of the plan; a check that fails does not break the page", async () => {
  const allowance = [
    { window: "5h", left: 75 },
    { window: "week", left: 40, resets: "2026-12-21T11:09:00.000Z" },
  ];
  const page = (chatgpt: () => Promise<any>) =>
    new Accounts({
      cloudflareFile: cf,
      azureFile: az,
      claude: async () => ({ state: "ok", detail: "Signed in." }),
      chatgpt,
      azureUsage: () => ({ used: 0, limit: 450000 }),
      thisPc: () => ({ pictures: false, speech: false }),
    });
  const ready = { state: "ok", detail: "Signed in with ChatGPT (Plus plan).", installed: true, allowance };
  expect((await page(async () => ready).info()).chatgpt).toEqual(ready);
  const missing = { state: "missing", detail: "Codex is not installed on this PC.", installed: false };
  expect((await page(async () => missing).info()).chatgpt).toEqual(missing);
  const broken = await page(async () => {
    throw new Error("boom");
  }).info();
  expect(broken.chatgpt).toEqual({ state: "unknown", detail: "OpenAI's Codex did not answer." });
});

test("a key that looks wrong is not stored at all", async () => {
  fs.writeFileSync(cf, `CLOUDFLARE_ACCOUNT_ID=${ACCOUNT}\nCLOUDFLARE_API_TOKEN=${TOKEN}\n`);
  const info = await make().save({ type: "saveKey", service: "cloudflare", accountId: "nope", token: "x" });
  expect(info.said?.ok).toBe(false);
  expect(readKey(cf)).toEqual({ accountId: ACCOUNT, token: TOKEN });
  expect(changed).toEqual([]);
});

test("removing a key empties it and keeps the rest of the file", async () => {
  fs.writeFileSync(az, `# note\nAZURE_SPEECH_KEY=${AZ}\nAZURE_SPEECH_REGION=westeurope\n`);
  const info = await make().remove("azure");
  expect(readAzureKey(az)).toBeNull();
  expect(fs.readFileSync(az, "utf8")).toBe("# note\nAZURE_SPEECH_KEY=\nAZURE_SPEECH_REGION=\n");
  expect(info.azure.state).toBe("missing");
  expect(changed).toEqual(["azure"]);
  expect((await make().remove("party.md")).said?.ok).toBe(false);
});

test("without keys nothing is asked of the services", async () => {
  const info = await make().info();
  expect(info.cloudflare.state).toBe("missing");
  expect(info.azure.state).toBe("missing");
  expect(fetched).toEqual([]);
});

test("the sign-ins are told apart from developer keys", async () => {
  expect((await checkClaude(async () => ({ subscriptionType: "max", email: "someone@example.com" }))).detail).toBe("Signed in on the Max plan. The GM plays on this sign-in; nothing is billed per reply.");
  expect((await checkClaude(async () => ({ apiKeySource: "ANTHROPIC_API_KEY" }))).state).toBe("bad");
  expect((await checkClaude(async () => ({}))).state).toBe("missing");
  expect((await checkClaude(async () => { throw new Error("x"); })).state).toBe("unknown");
  expect((await checkClaude(async () => ({ tokenSource: "oauth" }))).state).toBe("ok");
  // What the SDK answers on a PC where no one is signed in to Claude.
  expect((await checkClaude(async () => ({ tokenSource: "none", apiProvider: "firstParty" }))).state).toBe("missing");
});

test("claude auth status: not signed in → missing", async () => {
  const line = await checkClaude(async () => ({ loggedIn: false, authMethod: "none", apiProvider: "firstParty" }));
  expect(line).toEqual({ state: "missing", detail: "Claude is not signed in on this PC, so the GM cannot play." });
});

test("claude auth status: signed in with a subscription → ok, no email shown", async () => {
  const line = await checkClaude(async () => ({ loggedIn: true, authMethod: "claude.ai", subscriptionType: "max", email: "someone@example.com" }));
  expect(line).toEqual({ state: "ok", detail: "Signed in on the Max plan. The GM plays on this sign-in; nothing is billed per reply." });
  expect(line.detail).not.toContain("someone@example.com");
});

test("claude auth status: signed in with claude.ai but no plan named → still ok", async () => {
  expect(await checkClaude(async () => ({ loggedIn: true, authMethod: "claude.ai" }))).toEqual({
    state: "ok",
    detail: "Signed in. The GM plays on this sign-in; nothing is billed per reply.",
  });
});

test("claude auth status: a developer key without a plan → bad", async () => {
  for (const authMethod of ["api_key", "apiKey", "console"]) {
    const line = await checkClaude(async () => ({ loggedIn: true, authMethod }));
    expect(line.state).toBe("bad");
    expect(line.detail).toBe("Claude on this PC is set up with a developer key, which is billed per use. Sign in with your Claude subscription instead.");
  }
});

test("the SDK's account shapes are read as before", async () => {
  expect((await checkClaude(async () => ({ subscriptionType: "pro", tokenSource: "claude.ai" }))).detail).toBe("Signed in on the Pro plan. The GM plays on this sign-in; nothing is billed per reply.");
  expect((await checkClaude(async () => ({ apiKeySource: "ANTHROPIC_API_KEY" }))).state).toBe("bad");
  expect((await checkClaude(async () => ({ apiKeySource: "none", email: "a@b.c" }))).state).toBe("ok");
  expect((await checkClaude(async () => null)).state).toBe("missing");
});
