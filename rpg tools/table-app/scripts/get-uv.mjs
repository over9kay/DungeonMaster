// Fetches uv (the free tool that installs speech and pictures on a PC) into tools\uv.exe.
// The version is pinned and the download is checked against the SHA-256 that uv publishes with it.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const VERSION = "0.13.10";
const ASSET = "uv-x86_64-pc-windows-msvc.zip";
const BASE = `https://github.com/astral-sh/uv/releases/download/${VERSION}`;
const APP = path.resolve(import.meta.dirname, "..");
const TARGET = path.join(APP, "tools", "uv.exe");

async function fetchBytes(url) {
  const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(5 * 60_000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

// Everything downloaded goes into its own new, empty folder; only the checked uv.exe leaves it.
const work = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-uv-"));
try {
  const zip = await fetchBytes(`${BASE}/${ASSET}`);
  const published = (await fetchBytes(`${BASE}/${ASSET}.sha256`)).toString("utf8").trim().split(/\s+/)[0].toLowerCase();
  const actual = createHash("sha256").update(zip).digest("hex");
  if (!/^[0-9a-f]{64}$/.test(published) || actual !== published) throw new Error(`uv ${VERSION}: checksum does not match (expected ${published}, got ${actual})`);
  const zipFile = path.join(work, ASSET);
  fs.writeFileSync(zipFile, zip);
  const out = path.join(work, "out");
  fs.mkdirSync(out);
  // Windows' own tar reads zip files (named in full: another "tar" on the PATH may not).
  execFileSync(path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe"), ["-xf", zipFile, "-C", out], { stdio: "inherit" });
  const found = fs.readdirSync(out, { recursive: true }).map(String).find((p) => path.basename(p).toLowerCase() === "uv.exe");
  if (!found) throw new Error("uv.exe was not in the download");
  fs.mkdirSync(path.dirname(TARGET), { recursive: true });
  fs.copyFileSync(path.join(out, found), TARGET);
  console.log(`uv ${VERSION} checked (sha256 ${actual.slice(0, 16)}…) and saved to tools\\uv.exe`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
