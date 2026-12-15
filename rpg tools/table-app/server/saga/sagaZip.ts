// A small ZIP writer and a careful ZIP reader for saga files (".lemuria").
// No dependencies: node:zlib does the packing and the CRC32.
// The reader is fed files from USB sticks, so it trusts nothing in them.

import zlib from "node:zlib";

export class ZipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ZipError";
  }
}

export interface ZipEntry {
  name: string; // relative, "/" separators
  data: Buffer;
  /** Kept as it is, not packed again (for what is already packed, like a saga file inside a backup). Only for writing. */
  store?: boolean;
}

const DAMAGED = "This file is not a campaign from the Table, or it is damaged.";
const LOCKED = "This campaign file is locked with a password, and the Table can not open it.";
const STRANGE_PACKING = "This campaign file was packed in a way the Table can not open.";
const TOO_BIG_TO_WRITE = "This campaign is too big to put in one file (4 GB or more, or 65535 files or more).";
const TOO_MANY = "This campaign file has too many files in it.";
const TOO_BIG = "This campaign file is too big to open.";

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_END = 0x06054b50;
const SIG_ZIP64_LOCATOR = 0x07064b50;
const FLAG_ENCRYPTED = 0x0001;
const FLAG_DESCRIPTOR = 0x0008;
const FLAG_STRONG_ENCRYPTION = 0x0040;
const FLAG_UTF8 = 0x0800;
const MAX_U32 = 0xffffffff;
const MAX_U16 = 0xffff;
const MAX_NAME = 240;

const DEFAULT_MAX_ENTRIES = 20000;
const DEFAULT_MAX_TOTAL = 2 * 1024 * 1024 * 1024;

// ---------- names ----------

const RESERVED = new Set([
  "con", "prn", "aux", "nul", "conin$", "conout$",
  ...Array.from({ length: 9 }, (_, i) => `com${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `lpt${i + 1}`),
  "com¹", "com²", "com³", "lpt¹", "lpt²", "lpt³",
]);

/** Shows a name from a file safely inside a sentence. */
function shown(name: string): string {
  const clean = name.replace(/[\u0000-\u001f\u007f]/g, "?");
  return clean.length > 80 ? clean.slice(0, 77) + "..." : clean;
}

/** Returns why the name is not allowed, or null when it is fine. `name` has no trailing "/". */
function nameProblem(name: string): string | null {
  if (name.length === 0) return "a file without a name";
  if (name.length > MAX_NAME) return "a name that is too long";
  if (/[\u0000-\u001f\u007f]/.test(name)) return "a name with hidden control characters";
  if (name.startsWith("/") || name.startsWith("\\")) return "a name that points outside the saga";
  if (name.includes("\\")) return "a name with a backslash";
  if (name.includes(":")) return "a name with a colon";
  if (/[<>"|?*]/.test(name)) return "a name with a character Windows does not allow";
  for (const seg of name.split("/")) {
    if (seg.length === 0) return "a name with an empty folder";
    // Only a whole ".." points outside; a name like "wait...png" or "a..b.md" is an ordinary file.
    if (seg === "..") return "a name that points outside the saga";
    if (seg.endsWith(".") || seg.endsWith(" ")) return "a name that ends in a dot or a space";
    const base = seg.split(".")[0].trimEnd().toLowerCase();
    if (RESERVED.has(base)) return "a name Windows keeps for itself";
  }
  return null;
}

/** True when writeZip accepts this entry name. */
export function zipNameOk(name: string): boolean {
  return nameProblem(name) === null;
}

function checkName(name: string): void {
  const problem = nameProblem(name);
  if (problem) throw new ZipError(`This campaign file has ${problem}: "${shown(name)}".`);
}

const keyOf = (name: string) => name.normalize("NFC").toLowerCase();

/** Refuses duplicates (ignoring case) and names used both as a file and as a folder. */
function checkUnique(fileNames: string[]): void {
  const files = new Set<string>();
  const folders = new Set<string>();
  for (const name of fileNames) {
    const key = keyOf(name);
    if (files.has(key) || folders.has(key)) throw new ZipError(`This campaign file has the same name twice: "${shown(name)}".`);
    files.add(key);
    const segs = key.split("/");
    for (let i = 1; i < segs.length; i++) folders.add(segs.slice(0, i).join("/"));
  }
  for (const f of folders) {
    if (files.has(f)) throw new ZipError(`This campaign file has the same name twice: "${shown(f)}".`);
  }
}

// ---------- writing ----------

function dosDateTime(d: Date | undefined): { time: number; date: number } {
  if (!d || isNaN(d.getTime()) || d.getFullYear() < 1980 || d.getFullYear() > 2107) return { time: 0, date: (1 << 5) | 1 };
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/** Packs the entries into one ZIP file. Names must be safe (same rules as readZip). */
export function writeZip(entries: ZipEntry[], opts: { date?: Date } = {}): Buffer {
  if (entries.length >= MAX_U16) throw new ZipError(TOO_BIG_TO_WRITE);
  for (const e of entries) checkName(e.name);
  checkUnique(entries.map((e) => e.name));
  const { time, date } = dosDateTime(opts.date);
  const parts: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    if (e.data.length >= MAX_U32) throw new ZipError(TOO_BIG_TO_WRITE);
    const name = Buffer.from(e.name, "utf8");
    const crc = zlib.crc32(e.data) >>> 0;
    let method = 0;
    let payload = e.data;
    if (e.data.length > 0 && !e.store) {
      const packed = zlib.deflateRawSync(e.data);
      if (packed.length < e.data.length) {
        method = 8;
        payload = packed;
      }
    }
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(SIG_LOCAL, 0);
    lh.writeUInt16LE(20, 4); // version needed: 2.0
    lh.writeUInt16LE(FLAG_UTF8, 6);
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(time, 10);
    lh.writeUInt16LE(date, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(payload.length, 18);
    lh.writeUInt32LE(e.data.length, 22);
    lh.writeUInt16LE(name.length, 26);
    lh.writeUInt16LE(0, 28);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(SIG_CENTRAL, 0);
    ch.writeUInt16LE(20, 4); // made by: MS-DOS, 2.0
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(FLAG_UTF8, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(time, 12);
    ch.writeUInt16LE(date, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(payload.length, 20);
    ch.writeUInt32LE(e.data.length, 24);
    ch.writeUInt16LE(name.length, 28);
    // extra length, comment length, disk, internal attrs, external attrs: 0
    ch.writeUInt32LE(offset, 42);

    parts.push(lh, name, payload);
    centrals.push(ch, name);
    offset += 30 + name.length + payload.length;
    if (offset >= MAX_U32) throw new ZipError(TOO_BIG_TO_WRITE);
  }
  const cd = Buffer.concat(centrals);
  if (offset + cd.length >= MAX_U32) throw new ZipError(TOO_BIG_TO_WRITE);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(SIG_END, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}

// ---------- reading ----------

function findEnd(buf: Buffer): number {
  const last = buf.length - 22;
  const first = Math.max(0, last - 0xffff);
  for (let i = last; i >= first; i--) {
    if (buf.readUInt32LE(i) === SIG_END && i + 22 + buf.readUInt16LE(i + 20) <= buf.length) return i;
  }
  throw new ZipError(DAMAGED);
}

const utf8 = new TextDecoder("utf-8", { fatal: true });

function decodeName(bytes: Buffer): string {
  try {
    return utf8.decode(bytes);
  } catch {
    throw new ZipError(DAMAGED);
  }
}

interface Central {
  name: string;
  nameBytes: Buffer;
  flags: number;
  method: number;
  crc: number;
  csize: number;
  usize: number;
  offset: number;
}

/** Reads all files from a ZIP. Folders are skipped. Throws ZipError with a plain sentence on anything wrong. */
export function readZip(buf: Buffer, limits: { maxEntries?: number; maxTotalBytes?: number } = {}): ZipEntry[] {
  const maxEntries = limits.maxEntries ?? DEFAULT_MAX_ENTRIES;
  const maxTotal = limits.maxTotalBytes ?? DEFAULT_MAX_TOTAL;
  if (!Buffer.isBuffer(buf) || buf.length < 22) throw new ZipError(DAMAGED);

  const eocd = findEnd(buf);
  const disk = buf.readUInt16LE(eocd + 4);
  const cdDisk = buf.readUInt16LE(eocd + 6);
  const onDisk = buf.readUInt16LE(eocd + 8);
  const count = buf.readUInt16LE(eocd + 10);
  const cdSize = buf.readUInt32LE(eocd + 12);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  if (
    count === MAX_U16 || onDisk === MAX_U16 || cdSize === MAX_U32 || cdOffset === MAX_U32 ||
    (eocd >= 20 && buf.readUInt32LE(eocd - 20) === SIG_ZIP64_LOCATOR)
  ) {
    throw new ZipError(TOO_BIG);
  }
  if (disk !== 0 || cdDisk !== 0 || onDisk !== count) throw new ZipError(DAMAGED);
  if (cdOffset + cdSize > eocd) throw new ZipError(DAMAGED);
  if (count > maxEntries) throw new ZipError(TOO_MANY);

  // central directory
  const centrals: Central[] = [];
  let p = cdOffset;
  const cdEnd = cdOffset + cdSize;
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > cdEnd || buf.readUInt32LE(p) !== SIG_CENTRAL) throw new ZipError(DAMAGED);
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const startDisk = buf.readUInt16LE(p + 34);
    const offset = buf.readUInt32LE(p + 42);
    const next = p + 46 + nameLen + extraLen + commentLen;
    if (next > cdEnd) throw new ZipError(DAMAGED);
    const nameBytes = buf.subarray(p + 46, p + 46 + nameLen);
    const extra = buf.subarray(p + 46 + nameLen, p + 46 + nameLen + extraLen);
    p = next;

    if (csize === MAX_U32 || usize === MAX_U32 || offset === MAX_U32 || startDisk === MAX_U16 || hasZip64Extra(extra)) {
      throw new ZipError(TOO_BIG);
    }
    if (flags & (FLAG_ENCRYPTED | FLAG_STRONG_ENCRYPTION)) throw new ZipError(LOCKED);
    if (method !== 0 && method !== 8) throw new ZipError(STRANGE_PACKING);
    if (startDisk !== 0) throw new ZipError(DAMAGED);

    const raw = decodeName(nameBytes);
    const isDir = raw.endsWith("/");
    const name = isDir ? raw.slice(0, -1) : raw;
    checkName(name);
    if (isDir) continue;

    total += usize;
    if (total > maxTotal) throw new ZipError(TOO_BIG);
    centrals.push({ name, nameBytes, flags, method, crc, csize, usize, offset });
  }
  checkUnique(centrals.map((c) => c.name));

  // file data
  const out: ZipEntry[] = [];
  for (const c of centrals) {
    const lo = c.offset;
    if (lo + 30 > cdOffset || buf.readUInt32LE(lo) !== SIG_LOCAL) throw new ZipError(DAMAGED);
    const lFlags = buf.readUInt16LE(lo + 6);
    const lMethod = buf.readUInt16LE(lo + 8);
    const lCrc = buf.readUInt32LE(lo + 14);
    const lCsize = buf.readUInt32LE(lo + 18);
    const lUsize = buf.readUInt32LE(lo + 22);
    const lNameLen = buf.readUInt16LE(lo + 26);
    const lExtraLen = buf.readUInt16LE(lo + 28);
    const start = lo + 30 + lNameLen + lExtraLen;
    const end = start + c.csize;
    if (end > cdOffset) throw new ZipError(DAMAGED);
    if (lFlags & (FLAG_ENCRYPTED | FLAG_STRONG_ENCRYPTION)) throw new ZipError(LOCKED);
    if (lMethod !== c.method) throw new ZipError(DAMAGED);
    if (!buf.subarray(lo + 30, lo + 30 + lNameLen).equals(c.nameBytes)) throw new ZipError(DAMAGED);
    if (!(lFlags & FLAG_DESCRIPTOR) && !(c.flags & FLAG_DESCRIPTOR)) {
      if (lCrc !== c.crc || lCsize !== c.csize || lUsize !== c.usize) throw new ZipError(DAMAGED);
    }
    const packed = buf.subarray(start, end);

    let data: Buffer;
    if (c.method === 0) {
      if (c.csize !== c.usize) throw new ZipError(DAMAGED);
      data = Buffer.from(packed);
    } else {
      try {
        data = zlib.inflateRawSync(packed, { maxOutputLength: Math.max(1, c.usize) });
      } catch {
        throw new ZipError(DAMAGED);
      }
    }
    if (data.length !== c.usize) throw new ZipError(DAMAGED);
    if ((zlib.crc32(data) >>> 0) !== c.crc) throw new ZipError(DAMAGED);
    out.push({ name: c.name, data });
  }
  return out;
}

function hasZip64Extra(extra: Buffer): boolean {
  let i = 0;
  while (i + 4 <= extra.length) {
    const id = extra.readUInt16LE(i);
    const len = extra.readUInt16LE(i + 2);
    if (id === 0x0001) return true;
    i += 4 + len;
  }
  return false;
}

