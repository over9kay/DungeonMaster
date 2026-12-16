import crypto from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import type { ClientMsg, ServerMsg, SpeechInfo } from "../shared/protocol.ts";
import { readJsonObject } from "./jsonFile.ts";
import { isLocalHost, isLocalOrigin } from "./origin.ts";

/**
 * The door: how friends reach this Table from their own devices.
 *
 * The Table still listens on this PC only. A Cloudflare Tunnel on the same PC hands it requests that came in at
 * the door's address, and Cloudflare Access has already asked each friend for their email. The Table does not
 * take Cloudflare's word for that: every such request must carry Access's signed pass, which is checked here.
 * Whoever comes through the door is a guest. A guest sees the evening and plays in it, and can do nothing else.
 */
export interface Door {
  /** The address friends open, without "https://" ("table.liquidbrain.games"). */
  hostname: string;
  /** The Cloudflare One team name: passes are signed by https://<team>.cloudflareaccess.com. */
  team: string;
  /** The tag of the Access application that guards the address; a pass for any other application is refused. */
  aud: string;
  /** The name of the Cloudflare Tunnel the Table runs itself while it is open (doorTunnel.ts). Absent: the owner runs the tunnel. */
  tunnel?: string;
}

/** Who a request comes from: the host at this PC, or a guest whose email Cloudflare Access has checked. */
/** A guest without an email came by an invitation (invite.ts): Cloudflare checked their address at its own door, and `host` is the invitation's address. */
export type Caller = { role: "host" } | { role: "guest"; email: string } | { role: "guest"; email: null; host: string };

/** The door as door.json describes it, or null: without that file, or with one that is not complete, the door stays shut. */
export function readDoor(file: string): Door | null {
  const read = readJsonObject(file);
  if (read.status !== "ok") return null;
  const raw = read.value as Record<string, unknown>;
  const hostname = typeof raw.hostname === "string" ? raw.hostname.trim().toLowerCase() : "";
  const team = typeof raw.team === "string" ? raw.team.trim().toLowerCase() : "";
  const aud = typeof raw.aud === "string" ? raw.aud.trim().toLowerCase() : "";
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(hostname)) return null;
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(team)) return null;
  if (!/^[a-f0-9]{32,128}$/.test(aud)) return null;
  const tunnel = typeof raw.tunnel === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(raw.tunnel) ? raw.tunnel : null;
  return { hostname, team, aud, ...(tunnel ? { tunnel } : {}) };
}

type FetchKeys = (url: string) => Promise<unknown>;
const fetchKeys: FetchKeys = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

/**
 * The public keys Cloudflare Access signs its passes with. Access changes them every few weeks, so a pass signed
 * with a key not seen yet makes the Table ask again, but at most once a minute: a stream of made-up passes must
 * not become a stream of questions to Cloudflare.
 */
export class AccessKeys {
  private keys = new Map<string, crypto.KeyObject>();
  private asked = -Infinity;
  private asking: Promise<void> | null = null;

  constructor(
    private readonly url: string,
    private readonly fetchJson: FetchKeys = fetchKeys,
    private readonly now: () => number = Date.now,
  ) {}

  async key(kid: string): Promise<crypto.KeyObject | null> {
    const known = this.keys.get(kid);
    if (known) return known;
    if (this.now() - this.asked >= 60_000) await (this.asking ??= this.ask().finally(() => (this.asking = null)));
    else if (this.asking) await this.asking;
    return this.keys.get(kid) ?? null;
  }

  private async ask(): Promise<void> {
    this.asked = this.now();
    try {
      const body = (await this.fetchJson(this.url)) as { keys?: unknown };
      const keys = new Map<string, crypto.KeyObject>();
      for (const jwk of Array.isArray(body?.keys) ? body.keys : []) {
        if (!jwk || typeof jwk.kid !== "string" || jwk.kty !== "RSA") continue;
        try {
          keys.set(jwk.kid, crypto.createPublicKey({ key: jwk, format: "jwk" }));
        } catch {
          // A key that cannot be read signs nothing here.
        }
      }
      // An answer without keys is no answer: the keys already known stay.
      if (keys.size) this.keys = keys;
    } catch (e) {
      console.error("Could not fetch Cloudflare Access's keys:", e instanceof Error ? e.message : e);
    }
  }
}

/** Where Access publishes the keys of a team. */
export function accessKeysUrl(team: string): string {
  return `https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`;
}

function decodePart(part: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Checks a Cloudflare Access pass. Resolves to the guest's email, or to null for anything that is not a pass
 * for this door, signed by this team's Access, valid now and made out to a person.
 */
export async function checkPass(token: string | undefined, door: Door, keys: Pick<AccessKeys, "key">, nowMs: number = Date.now()): Promise<string | null> {
  if (!token || token.length > 8192) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const header = decodePart(parts[0]);
  const claims = decodePart(parts[1]);
  if (!header || !claims) return null;
  // Only the one way Access signs. Never "none", and never a way in which the public key would be the secret.
  if (header.alg !== "RS256" || typeof header.kid !== "string") return null;
  const key = await keys.key(header.kid);
  if (!key || key.asymmetricKeyType !== "rsa") return null;
  let signed = false;
  try {
    signed = crypto.verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], "base64url"));
  } catch {
    return null;
  }
  if (!signed) return null;
  const now = nowMs / 1000;
  if (claims.iss !== `https://${door.team}.cloudflareaccess.com`) return null;
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(door.aud)) return null;
  if (typeof claims.exp !== "number" || claims.exp <= now) return null;
  // A minute of grace for clocks that disagree.
  if (typeof claims.nbf === "number" && claims.nbf > now + 60) return null;
  if (typeof claims.iat === "number" && claims.iat > now + 60) return null;
  // A pass for a program (a service token) has no email: guests are people.
  if (typeof claims.email !== "string" || !/^[^\s@]+@[^\s@]+$/.test(claims.email)) return null;
  return claims.email.toLowerCase();
}

/** Headers Cloudflare and its tunnel put on what they pass along. A request that has one did not start at this PC's own page. */
const PASSED_ALONG = ["cf-connecting-ip", "cf-ray", "cf-visitor", "cf-access-jwt-assertion", "cf-access-authenticated-user-email", "cdn-loop", "x-forwarded-for", "x-forwarded-proto", "x-forwarded-host", "forwarded"];

/**
 * Who is knocking, or null when the request is let in by no rule.
 * The host: addressed to this PC by a local name, and not passed along by anyone.
 * A guest: addressed to the door's address, with a pass that checks out. Everything else stays outside.
 */
export async function whoKnocks(headers: IncomingHttpHeaders, port: number, door: Door | null, pass: (token: string | undefined) => Promise<string | null>): Promise<Caller | null> {
  if (isLocalHost(headers.host, port)) return PASSED_ALONG.some((name) => headers[name] !== undefined) ? null : { role: "host" };
  if (!door || headers.host !== door.hostname) return null;
  const token = headers["cf-access-jwt-assertion"];
  const email = await pass(typeof token === "string" ? token : undefined);
  return email ? { role: "guest", email } : null;
}

/** True when the page that sent the request is the Table's own, as this caller reaches it. */
export function ownOrigin(caller: Caller, origin: string | undefined, port: number, door: Door | null): boolean {
  if (caller.role === "host") return isLocalOrigin(origin, port);
  if (caller.email === null) return origin === `https://${caller.host}`;
  return !!door && origin === `https://${door.hostname}`;
}

/**
 * What a guest may ask of the Table: to be shown the evening, and to play in it. Nothing is allowed by not being
 * listed: starting or ending an evening, going back, settings, accounts, keys, campaigns, add-ons and Quit are the host's.
 */
const GUEST_MAY_SEND: ReadonlySet<ClientMsg["type"]> = new Set(["hello", "name", "sit", "sendRound", "roll", "dropRoll", "rollAfter", "tracker", "fightClick"]);

export function guestMaySend(type: string): boolean {
  return GUEST_MAY_SEND.has(type as ClientMsg["type"]);
}

/** What a guest is told as it is: the story and the table's state. */
const GUEST_HEARS: ReadonlySet<ServerMsg["type"]> = new Set(["world", "look", "points", "roundText", "bye", "gmDelta", "gmDone", "busy", "party", "itemUpdate", "notice", "pendingRolls", "board", "scene", "seats", "say"]);

/** Before an evening a guest's page has nothing to say or hear. */
const NO_SPEECH = { status: "off", reason: "The voice plays at the host's table." } as const;
/** In an evening a guest hears the Game Master's voice when the host's PC can make it. (The microphone stays the host's: the page has none for a guest.) */
const guestSpeech = (speech: SpeechInfo): SpeechInfo => (speech.status === "ready" ? speech : { status: "off", reason: "The Game Master's voice is not available at your host's table right now." });

/**
 * A message as a guest gets it, or null when it is not for guests. The campaigns on this PC, its folders, the
 * accounts and everything on the settings pages are the host's: a guest learns of an evening, never of the rest.
 */
export function forGuest(msg: ServerMsg): ServerMsg | null {
  if (msg.type === "campaigns") {
    return { type: "campaigns", campaigns: [], systems: [], ...(msg.version ? { version: msg.version } : {}), settings: { sendImmediately: false }, speech: NO_SPEECH, pictures: null, voices: null, model: null };
  }
  if (msg.type === "evening") return { ...msg, speech: guestSpeech(msg.speech), pictures: null, voices: null, model: null };
  if (msg.type === "speech") return { ...msg, speech: guestSpeech(msg.speech) };
  return GUEST_HEARS.has(msg.type) ? msg : null;
}
