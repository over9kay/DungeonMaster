import fs from "node:fs";
import type { AccountLine, AccountsInfo, ClientMsg, KeyService } from "../shared/protocol.ts";
import { readAzureKey, type AzureKey } from "./azureVoice.ts";
import { readKey, type CloudflareKey } from "./pictures/cloudflare.ts";

type SaveMsg = Extract<ClientMsg, { type: "saveKey" }>;
const TIMEOUT_MS = 15_000;
const SIGN_IN_TIMEOUT_MS = 25_000;

/**
 * Sets values in a KEY=value file and leaves every other line (the explanations in it) as it
 * is. Written to a second file first, so a crash never leaves half a key behind.
 */
export function writeEnv(file: string, values: Record<string, string>): void {
  let lines: string[] = [];
  try {
    lines = fs.readFileSync(file, "utf8").replace(/^﻿/, "").split(/\r?\n/);
  } catch {
    // no file yet
  }
  while (lines.length && lines.at(-1) === "") lines.pop();
  const left = new Map(Object.entries(values));
  const out = lines.map((line) => {
    const name = line.match(/^\s*([A-Z_]+)\s*=/)?.[1];
    if (name === undefined || !left.has(name)) return line;
    const value = left.get(name)!;
    left.delete(name);
    return `${name}=${value}`;
  });
  for (const [name, value] of left) out.push(`${name}=${value}`);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, out.join("\n") + "\n");
  fs.renameSync(tmp, file);
}

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** What was typed, as it will be stored; or one sentence saying what is wrong with it. */
export function cleanKey(msg: SaveMsg): { values: Record<string, string> } | { problem: string } {
  if (msg?.service === "cloudflare") {
    const accountId = clean(msg.accountId).toLowerCase();
    const token = clean(msg.token);
    if (!/^[0-9a-f]{32}$/.test(accountId)) return { problem: "The Cloudflare Account ID is 32 letters and digits (0-9, a-f). Copy it again from the Cloudflare dashboard." };
    if (!/^[A-Za-z0-9_-]{20,200}$/.test(token)) return { problem: "That does not look like a Cloudflare API token. Copy the whole token, without spaces." };
    return { values: { CLOUDFLARE_ACCOUNT_ID: accountId, CLOUDFLARE_API_TOKEN: token } };
  }
  if (msg?.service === "azure") {
    const key = clean(msg.key);
    const region = clean(msg.region).toLowerCase().replace(/\s+/g, "");
    if (!/^[A-Za-z0-9]{20,200}$/.test(key)) return { problem: "That does not look like an Azure Speech key. Copy KEY 1 from the Speech resource, without spaces." };
    if (!/^[a-z0-9]{3,40}$/.test(region)) return { problem: "The region is one word such as westeurope or germanywestcentral. Copy it from the Speech resource." };
    return { values: { AZURE_SPEECH_KEY: key, AZURE_SPEECH_REGION: region } };
  }
  return { problem: "That key was not understood." };
}

/** Asks Cloudflare whether the key may use its picture models. Costs nothing. */
export async function checkCloudflare(key: CloudflareKey | null, fetchFn: typeof fetch = fetch): Promise<AccountLine> {
  if (!key) return { state: "missing", detail: "No key is stored. Without one, Cloudflare paints nothing." };
  try {
    const res = await fetchFn(`https://api.cloudflare.com/client/v4/accounts/${key.accountId}/ai/models/search?per_page=1`, {
      headers: { Authorization: `Bearer ${key.token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return { state: "ok", detail: "The key works. Free: about 80 quick pictures a day, or some six fine ones." };
    if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) {
      return { state: "bad", detail: "Cloudflare did not accept this Account ID and token." };
    }
  } catch {
    // no answer: said below
  }
  return { state: "unknown", detail: "A key is stored, but Cloudflare could not be reached to check it." };
}

/** Asks Azure whether the key works, by asking for its list of voices. Costs nothing. */
export async function checkAzure(key: AzureKey | null, usage: { used: number; limit: number }, fetchFn: typeof fetch = fetch): Promise<AccountsInfo["azure"]> {
  if (!key) return { state: "missing", detail: "No key is stored. The narrator then speaks with the voices on this PC." };
  const count = `${usage.used.toLocaleString("en")} of ${usage.limit.toLocaleString("en")} free characters used this month.`;
  try {
    const res = await fetchFn(`https://${key.region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
      headers: { "Ocp-Apim-Subscription-Key": key.key },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return { state: "ok", detail: `The key works. ${count}`, ...usage };
    if (res.status === 401 || res.status === 403) return { state: "bad", detail: "Azure did not accept this key for this region." };
  } catch {
    // no answer, or no such region
  }
  return { state: "unknown", detail: `A key is stored, but Azure could not be reached to check it. Is the region right? ${count}`, ...usage };
}

/**
 * What Claude says about the sign-in the GM plays on. `ask` returns either the SDK's account
 * information or what "claude auth status --json" prints ({loggedIn, authMethod, subscriptionType}).
 */
export async function checkClaude(ask: () => Promise<unknown>): Promise<AccountLine> {
  let info: any;
  try {
    info = await ask();
  } catch {
    return { state: "unknown", detail: "Claude did not answer. If the GM does not reply either, sign in to Claude on this PC again." };
  }
  const missing: AccountLine = { state: "missing", detail: "Claude is not signed in on this PC, so the GM cannot play." };
  // "auth status" says plainly when no one is signed in.
  if (info?.loggedIn === false) return missing;
  const plan = typeof info?.subscriptionType === "string" ? info.subscriptionType.trim().slice(0, 30) : "";
  // A developer key would be billed per use: the Table removes it from its own surroundings, and says so if Claude still reports one.
  const keySource = typeof info?.apiKeySource === "string" ? info.apiKeySource.trim().toLowerCase() : "";
  const authMethod = typeof info?.authMethod === "string" ? info.authMethod.trim().toLowerCase() : "";
  const byKey = (keySource && keySource !== "none") || (authMethod && authMethod !== "claude.ai" && authMethod !== "none");
  if (byKey && !plan) {
    return { state: "bad", detail: "Claude on this PC is set up with a developer key, which is billed per use. Sign in with your Claude subscription instead." };
  }
  if (plan || info?.email || info?.tokenSource || info?.loggedIn === true) {
    return { state: "ok", detail: `Signed in${plan ? ` on the ${plan[0].toUpperCase()}${plan.slice(1)} plan` : ""}. The GM plays on this sign-in; nothing is billed per reply.` };
  }
  return missing;
}

/** What Codex says about the ChatGPT sign-in. `status` returns the words of "codex login status". */
export async function checkChatgpt(installed: boolean, status: () => Promise<string>): Promise<AccountLine> {
  if (!installed) return { state: "missing", detail: "The ChatGPT painter is not installed on this PC." };
  let said: string;
  try {
    said = (await status()).toLowerCase();
  } catch {
    return { state: "unknown", detail: "The ChatGPT painter did not answer." };
  }
  if (/api key/.test(said) && /logged in/.test(said) && !/not logged in/.test(said)) {
    return { state: "bad", detail: "The ChatGPT painter is signed in with a developer key, which is billed per picture. Sign in with your ChatGPT account instead." };
  }
  if (/not logged in/.test(said)) return { state: "missing", detail: "Not signed in. Open the Codex app and sign in with your ChatGPT account." };
  if (/logged in/.test(said)) return { state: "ok", detail: "Signed in with ChatGPT. Pictures count against your plan's own limits; nothing is billed per picture." };
  return { state: "unknown", detail: "The ChatGPT painter did not say whether it is signed in." };
}

export interface AccountsDeps {
  cloudflareFile: string;
  azureFile: string;
  claude: () => Promise<AccountLine>;
  chatgpt: () => Promise<AccountLine>;
  azureUsage: () => { used: number; limit: number };
  thisPc: () => AccountsInfo["thisPc"];
  /** A key was stored or removed: whatever depends on it should look again. */
  onChange?: (service: KeyService) => void | Promise<void>;
  fetch?: typeof fetch;
}

const FILE_PROBLEM = "The key could not be stored. Is the file open in another program?";

/** Everything the "Accounts & keys" page shows and does. A key goes in; it never comes out. */
export class Accounts {
  private readonly deps: AccountsDeps;
  constructor(deps: AccountsDeps) {
    this.deps = deps;
  }

  async info(said: AccountsInfo["said"] = null): Promise<AccountsInfo> {
    const { deps } = this;
    // A sign-in check that never answers must not leave the page waiting for ever.
    const within = (check: Promise<AccountLine>, name: string) =>
      Promise.race([
        check.catch((): AccountLine => ({ state: "unknown", detail: `${name} did not answer.` })),
        new Promise<AccountLine>((resolve) => setTimeout(() => resolve({ state: "unknown", detail: `${name} did not answer in time. Press "Check again".` }), SIGN_IN_TIMEOUT_MS).unref?.()),
      ]);
    const [claude, chatgpt, cloudflare, azure] = await Promise.all([
      within(deps.claude(), "Claude"),
      within(deps.chatgpt(), "The ChatGPT painter"),
      checkCloudflare(readKey(deps.cloudflareFile), deps.fetch),
      checkAzure(readAzureKey(deps.azureFile), deps.azureUsage(), deps.fetch),
    ]);
    return { claude, chatgpt, cloudflare, azure, thisPc: deps.thisPc(), said };
  }

  async save(msg: SaveMsg): Promise<AccountsInfo> {
    const cleaned = cleanKey(msg);
    if ("problem" in cleaned) return this.info({ ok: false, text: cleaned.problem });
    const service: KeyService = msg.service;
    const name = service === "cloudflare" ? "Cloudflare" : "Azure";
    const v = cleaned.values;
    // Asked before anything is written: a mistyped key never replaces one that works.
    const line =
      service === "cloudflare"
        ? await checkCloudflare({ accountId: v.CLOUDFLARE_ACCOUNT_ID, token: v.CLOUDFLARE_API_TOKEN }, this.deps.fetch)
        : await checkAzure({ key: v.AZURE_SPEECH_KEY, region: v.AZURE_SPEECH_REGION }, this.deps.azureUsage(), this.deps.fetch);
    if (line.state === "bad") {
      return this.info({ ok: false, text: `${name} did not accept this key, so it was not stored. Nothing was changed. Copy it again and check for missing characters.` });
    }
    if (line.state !== "ok") {
      // No answer (no internet, or for Azure a region that does not exist): better not stored than stored wrong.
      const why = service === "azure" ? "Azure could not be reached to check it. Is the region spelled as in the Speech resource, and is this PC online?" : "Cloudflare could not be reached to check it. Is this PC online?";
      return this.info({ ok: false, text: `The key was not stored: ${why} Nothing was changed.` });
    }
    try {
      writeEnv(service === "cloudflare" ? this.deps.cloudflareFile : this.deps.azureFile, v);
    } catch (e) {
      // Only the kind of failure is logged, never what was to be written.
      console.error("Could not store a key:", (e as NodeJS.ErrnoException)?.code ?? "error");
      return this.info({ ok: false, text: FILE_PROBLEM });
    }
    await this.deps.onChange?.(service);
    return this.info({ ok: true, text: `The ${name} key works and is stored.` });
  }

  async remove(service: unknown): Promise<AccountsInfo> {
    if (service !== "cloudflare" && service !== "azure") return this.info({ ok: false, text: "That key was not understood." });
    const file = service === "cloudflare" ? this.deps.cloudflareFile : this.deps.azureFile;
    try {
      if (fs.existsSync(file)) {
        writeEnv(file, service === "cloudflare" ? { CLOUDFLARE_ACCOUNT_ID: "", CLOUDFLARE_API_TOKEN: "" } : { AZURE_SPEECH_KEY: "", AZURE_SPEECH_REGION: "" });
      }
    } catch (e) {
      console.error("Could not remove a key:", (e as NodeJS.ErrnoException)?.code ?? "error");
      return this.info({ ok: false, text: "The key could not be removed. Is the file open in another program?" });
    }
    await this.deps.onChange?.(service);
    return this.info({ ok: true, text: `The ${service === "cloudflare" ? "Cloudflare" : "Azure"} key is removed from this PC.` });
  }
}
