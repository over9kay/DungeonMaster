import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, test } from "vitest";
import { readZip, writeZip, ZipError, type ZipEntry } from "../server/saga/sagaZip.ts";

const DAMAGED = "This file is not a campaign from the Table, or it is damaged.";

// ---------- a raw ZIP builder that does no checks, so tests can make bad files ----------

interface RawEntry {
  name: string | Buffer;
  data?: Buffer; // uncompressed
  method?: number; // 0 or 8 (or anything, for tests)
  flags?: number;
  crc?: number; // override
  usize?: number; // override declared uncompressed size
  csize?: number; // override declared compressed size
  payload?: Buffer; // override the stored bytes
  centralExtra?: Buffer;
  localName?: Buffer;
}

function rawZip(entries: RawEntry[], o: { totalOverride?: number; diskOverride?: number; cdOffsetOverride?: number; zip64Locator?: boolean; comment?: Buffer } = {}): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.isBuffer(e.name) ? e.name : Buffer.from(e.name, "utf8");
    const data = e.data ?? Buffer.alloc(0);
    const method = e.method ?? 8;
    const payload = e.payload ?? (method === 8 ? zlib.deflateRawSync(data) : data);
    const crc = e.crc ?? zlib.crc32(data);
    const usize = e.usize ?? data.length;
    const csize = e.csize ?? payload.length;
    const flags = e.flags ?? 0x0800;
    const localName = e.localName ?? name;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(flags, 6);
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0x21, 12);
    lh.writeUInt32LE(crc >>> 0, 14);
    lh.writeUInt32LE(csize >>> 0, 18);
    lh.writeUInt32LE(usize >>> 0, 22);
    lh.writeUInt16LE(localName.length, 26);
    lh.writeUInt16LE(0, 28);
    const local = Buffer.concat([lh, localName, payload]);
    const extra = e.centralExtra ?? Buffer.alloc(0);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(flags, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(crc >>> 0, 16);
    ch.writeUInt32LE(csize >>> 0, 20);
    ch.writeUInt32LE(usize >>> 0, 24);
    ch.writeUInt16LE(name.length, 28);
    ch.writeUInt16LE(extra.length, 30);
    ch.writeUInt32LE(offset, 42);
    centrals.push(Buffer.concat([ch, name, extra]));
    locals.push(local);
    offset += local.length;
  }
  const cd = Buffer.concat(centrals);
  const comment = o.comment ?? Buffer.alloc(0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(o.diskOverride ?? 0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(o.totalOverride ?? entries.length, 8);
  end.writeUInt16LE(o.totalOverride ?? entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(o.cdOffsetOverride ?? offset, 16);
  end.writeUInt16LE(comment.length, 20);
  const parts = [...locals, cd];
  if (o.zip64Locator) {
    const loc = Buffer.alloc(20);
    loc.writeUInt32LE(0x07064b50, 0);
    parts.push(loc);
  }
  parts.push(end, comment);
  return Buffer.concat(parts);
}

function refuses(buf: Buffer, message?: string | RegExp, limits?: { maxEntries?: number; maxTotalBytes?: number }) {
  let err: unknown;
  try {
    readZip(buf, limits);
  } catch (e) {
    err = e;
  }
  expect(err).toBeInstanceOf(ZipError);
  if (message !== undefined) {
    if (typeof message === "string") expect((err as Error).message).toBe(message);
    else expect((err as Error).message).toMatch(message);
  }
}

const byName = (entries: ZipEntry[]) => Object.fromEntries(entries.map((e) => [e.name, e.data]));

// ---------- round trips ----------

describe("round trip", () => {
  test("text, binary, random, empty and UTF-8 names come back exactly", () => {
    const random = crypto.randomBytes(200_000);
    const text = Buffer.from("# Chronicle\n\n".repeat(500), "utf8");
    const bin = Buffer.from(Array.from({ length: 1024 }, (_, i) => i % 256));
    const entries: ZipEntry[] = [
      { name: "chronicle.md", data: text },
      { name: "pictures/raw.bin", data: bin },
      { name: "pictures/noise.png", data: random },
      { name: "undone.md", data: Buffer.alloc(0) },
      { name: "Gräfin/Ölbild.png", data: Buffer.from("öl", "utf8") },
    ];
    const zip = writeZip(entries);
    const back = readZip(zip);
    expect(back.map((e) => e.name)).toEqual(entries.map((e) => e.name));
    for (const e of entries) expect(byName(back)[e.name].equals(e.data)).toBe(true);
    // compressible text is smaller than its raw size inside the zip
    expect(zip.length).toBeLessThan(text.length + random.length + bin.length);
  });

  test("incompressible data is stored (method 0), text is deflated (method 8)", () => {
    const zip = writeZip([
      { name: "a.bin", data: crypto.randomBytes(5000) },
      { name: "b.md", data: Buffer.from("x".repeat(5000)) },
    ]);
    const methods: number[] = [];
    for (let i = 0; (i = zip.indexOf(Buffer.from([0x50, 0x4b, 1, 2]), i)) >= 0; i += 4) methods.push(zip.readUInt16LE(i + 10));
    expect(methods).toEqual([0, 8]);
  });

  test("names are marked UTF-8 (bit 11) and the date can be given", () => {
    const zip = writeZip([{ name: "Ölbild.png", data: Buffer.from("x") }], { date: new Date(2026, 10, 28, 13, 45, 20) });
    expect(zip.readUInt16LE(6) & 0x0800).toBe(0x0800);
    const time = zip.readUInt16LE(10);
    const date = zip.readUInt16LE(12);
    expect(time).toBe((13 << 11) | (45 << 5) | 10);
    expect(date).toBe(((2026 - 1980) << 9) | (11 << 5) | 28);
  });

  test("an empty zip round trips", () => {
    expect(readZip(writeZip([]))).toEqual([]);
  });

  test("a zip with a comment after the end record still reads", () => {
    const zip = rawZip([{ name: "a.md", data: Buffer.from("hi") }], { comment: Buffer.from("made somewhere") });
    expect(readZip(zip)[0].data.toString()).toBe("hi");
  });

  test("directory entries are skipped", () => {
    const zip = rawZip([
      { name: "pictures/", method: 0 },
      { name: "pictures/a.png", data: Buffer.from("png") },
    ]);
    expect(readZip(zip).map((e) => e.name)).toEqual(["pictures/a.png"]);
  });

  test("the writer refuses names the reader would refuse", () => {
    expect(() => writeZip([{ name: "../x", data: Buffer.from("") }])).toThrow(ZipError);
    expect(() => writeZip([{ name: "a.md", data: Buffer.from("") }, { name: "A.md", data: Buffer.from("") }])).toThrow(ZipError);
  });

  test("the writer refuses 65535 entries or more (would need zip64)", () => {
    const many = Array.from({ length: 65535 }, (_, i) => ({ name: `f${i}`, data: Buffer.alloc(0) }));
    expect(() => writeZip(many)).toThrow(ZipError);
  });
});

// ---------- refusals ----------

describe("refuses damaged or strange files", () => {
  const good = () => writeZip([{ name: "party.md", data: Buffer.from("The party: Brakka and Ilsa.".repeat(20)) }]);

  test("not a zip at all", () => {
    refuses(Buffer.from("hello, this is a text file and not a zip at all"), DAMAGED);
    refuses(Buffer.alloc(0), DAMAGED);
    refuses(crypto.randomBytes(5000), DAMAGED);
  });

  test("truncated files", () => {
    const zip = good();
    for (const cut of [1, 10, 22, 30, zip.length - 22, zip.length - 30]) refuses(zip.subarray(0, zip.length - cut));
    refuses(zip.subarray(30), DAMAGED); // front cut off
  });

  test("bad CRC", () => {
    refuses(rawZip([{ name: "a.md", data: Buffer.from("hello"), crc: 12345 }]), DAMAGED);
    refuses(rawZip([{ name: "a.md", data: Buffer.from("hello"), method: 0, crc: 12345 }]), DAMAGED);
  });

  test("a flipped byte in the packed data", () => {
    const zip = good();
    const bad = Buffer.from(zip);
    bad[30 + "party.md".length + 3] ^= 0xff;
    refuses(bad);
  });

  test("declared size does not match the data", () => {
    const data = Buffer.from("hello hello hello hello");
    refuses(rawZip([{ name: "a.md", data, usize: data.length - 1 }]), DAMAGED);
    refuses(rawZip([{ name: "a.md", data, usize: data.length + 1 }]), DAMAGED);
    refuses(rawZip([{ name: "a.md", data, method: 0, usize: data.length + 1 }]), DAMAGED);
  });

  test("a local header that does not match the directory", () => {
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x"), localName: Buffer.from("b.md") }]), DAMAGED);
  });

  test("encrypted entries", () => {
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x"), flags: 0x0801 }]), /password/i);
  });

  test("unsupported methods", () => {
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x"), method: 12 }]), /can not open/i);
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x"), method: 14 }]), /can not open/i);
  });

  test("zip64 markers", () => {
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x") }], { zip64Locator: true }));
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x"), usize: 0xffffffff }]));
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x"), centralExtra: Buffer.from([1, 0, 0, 0]) }]));
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x") }], { totalOverride: 0xffff }));
  });

  test("split over several disks", () => {
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x") }], { diskOverride: 1 }), DAMAGED);
  });

  test("central directory pointing outside the file", () => {
    refuses(rawZip([{ name: "a.md", data: Buffer.from("x") }], { cdOffsetOverride: 999999 }), DAMAGED);
  });

  test("too many entries", () => {
    const entries = Array.from({ length: 11 }, (_, i) => ({ name: `f${i}.md`, data: Buffer.from("x") }));
    const zip = writeZip(entries);
    expect(readZip(zip, { maxEntries: 11 })).toHaveLength(11);
    refuses(zip, /too many/i, { maxEntries: 10 });
  });

  test("too much unpacked data (zip bomb)", () => {
    const zeros = Buffer.alloc(1_000_000);
    const zip = writeZip([{ name: "a.bin", data: zeros }, { name: "b.bin", data: zeros }]);
    expect(zip.length).toBeLessThan(10_000);
    expect(readZip(zip, { maxTotalBytes: 2_000_000 })).toHaveLength(2);
    refuses(zip, /too big/i, { maxTotalBytes: 1_999_999 });
  });

  test("a bomb that lies about its size is stopped at the declared size", () => {
    const zeros = Buffer.alloc(50_000_000);
    refuses(rawZip([{ name: "a.bin", data: zeros, usize: 100 }]), DAMAGED);
  });

  test("invalid UTF-8 in a name", () => {
    refuses(rawZip([{ name: Buffer.from([0x47, 0x72, 0xe4, 0x66]), data: Buffer.from("x") }]));
  });

  const badNames: [string, string][] = [
    ["empty", ""],
    ["slash only", "/"],
    ["absolute slash", "/etc/passwd"],
    ["absolute backslash", "\\Windows\\x"],
    ["drive letter", "C:/x.md"],
    ["drive letter no slash", "C:x.md"],
    ["dot dot", "../evil.md"],
    ["dot dot inside", "pictures/../../evil.md"],
    ["dot dot plain", ".."],
    ["backslash", "pictures\\a.png"],
    ["alternate data stream", "party.md:secret"],
    ["NUL", "party.md\u0000.png"],
    ["control char", "party\u0007.md"],
    ["DEL char", "party\u007f.md"],
    ["newline", "party\n.md"],
    ["segment ending in dot", "pictures./a.png"],
    ["file ending in dot", "party."],
    ["single dot segment", "./party.md"],
    ["segment ending in space", "pictures /a.png"],
    ["file ending in space", "party.md "],
    ["empty segment", "pictures//a.png"],
    ["reserved con", "con"],
    ["reserved CON.txt", "CON.txt"],
    ["reserved prn", "pictures/prn.png"],
    ["reserved aux", "aux/a.md"],
    ["reserved nul", "Nul.md"],
    ["reserved com1", "com1"],
    ["reserved COM9", "x/COM9.log"],
    ["reserved lpt1", "lpt1.txt"],
    ["reserved lpt9", "LPT9"],
    ["reserved con space dot", "con .txt"],
    ["reserved nul spaces dot", "x/NUL  .md"],
    ["too long", "a".repeat(241)],
    ["angle bracket", "a<b.md"],
    ["question mark", "what?.md"],
    ["star", "*.md"],
    ["pipe", "a|b.md"],
    ["quote", 'a"b.md'],
  ];
  for (const [label, name] of badNames) {
    test(`refuses name: ${label}`, () => {
      refuses(rawZip([{ name, data: Buffer.from("x") }]));
      expect(() => writeZip([{ name, data: Buffer.from("x") }])).toThrow(ZipError);
    });
  }

  test("refuses bad names on directory entries too", () => {
    refuses(rawZip([{ name: "../", method: 0 }]));
  });

  test("names that are fine", () => {
    const ok = ["con2.md", "console.md", "com10.txt", "lpt.md", "a".repeat(240), "Gräfin/Ölbild.png", ".hidden", "a.b.c.md", "Saga 1/chronicle (old).md"];
    const zip = rawZip(ok.map((name) => ({ name, data: Buffer.from(name) })));
    expect(readZip(zip).map((e) => e.name)).toEqual(ok);
  });

  test("two dots inside a name are an ordinary file name; only a whole \"..\" part is refused", () => {
    const zip = rawZip([{ name: "a..b.md", data: Buffer.from("x") }, { name: "pictures/wait...png.jpg", data: Buffer.from("y") }]);
    expect(readZip(zip).map((e) => e.name)).toEqual(["a..b.md", "pictures/wait...png.jpg"]);
    refuses(rawZip([{ name: "pictures/../party.md", data: Buffer.from("x") }]));
  });

  test("duplicates, ignoring case", () => {
    refuses(rawZip([{ name: "party.md", data: Buffer.from("1") }, { name: "party.md", data: Buffer.from("2") }]));
    refuses(rawZip([{ name: "Pictures/A.png", data: Buffer.from("1") }, { name: "pictures/a.PNG", data: Buffer.from("2") }]));
    refuses(rawZip([{ name: "Gräfin.md", data: Buffer.from("1") }, { name: "GRÄFIN.md", data: Buffer.from("2") }]));
  });

  test("a name used both as a file and as a folder", () => {
    refuses(rawZip([{ name: "pictures", data: Buffer.from("1") }, { name: "Pictures/a.png", data: Buffer.from("2") }]));
    refuses(rawZip([{ name: "pictures/a.png", data: Buffer.from("2") }, { name: "pictures", data: Buffer.from("1") }]));
  });

  test("the error never throws anything but ZipError for random damage", () => {
    const zip = good();
    for (let i = 0; i < 300; i++) {
      const bad = Buffer.from(zip);
      const n = 1 + (i % 4);
      for (let k = 0; k < n; k++) bad[crypto.randomInt(bad.length)] = crypto.randomInt(256);
      try {
        readZip(bad);
      } catch (e) {
        expect(e).toBeInstanceOf(ZipError);
      }
    }
  });
});

// ---------- zips made by Windows ----------

describe.runIf(process.platform === "win32")("zips made by Windows", () => {
  function tempDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), "sagazip-"));
  }

  test(
    "Compress-Archive (flat, non-ASCII name) reads correctly",
    () => {
      const dir = tempDir();
      const src = path.join(dir, "src");
      fs.mkdirSync(src);
      const random = crypto.randomBytes(30_000);
      fs.writeFileSync(path.join(src, "party.md"), "Brakka\nIlsa\n".repeat(100));
      fs.writeFileSync(path.join(src, "Ölbild.png"), random);
      fs.writeFileSync(path.join(src, "empty.md"), "");
      const out = path.join(dir, "out.zip");
      execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Compress-Archive -Path '${src}\\*' -DestinationPath '${out}'`]);
      const got = byName(readZip(fs.readFileSync(out)));
      expect(Object.keys(got).sort()).toEqual(["empty.md", "party.md", "Ölbild.png"].sort());
      expect(got["party.md"].toString()).toBe("Brakka\nIlsa\n".repeat(100));
      expect(got["Ölbild.png"].equals(random)).toBe(true);
      expect(got["empty.md"].length).toBe(0);
      fs.rmSync(dir, { recursive: true, force: true });
    },
    60_000,
  );

  test(
    "Windows tar (nested folders, data descriptors) reads correctly",
    () => {
      const dir = tempDir();
      const src = path.join(dir, "src");
      fs.mkdirSync(path.join(src, "pictures", "old"), { recursive: true });
      fs.writeFileSync(path.join(src, "party.md"), "party");
      fs.writeFileSync(path.join(src, "pictures", "old", "map.png"), Buffer.from([1, 2, 3, 4]));
      const out = path.join(dir, "t.zip");
      execFileSync("C:\\Windows\\System32\\tar.exe", ["-a", "-c", "-f", out, "-C", src, "party.md", "pictures"]);
      const got = byName(readZip(fs.readFileSync(out)));
      expect(Object.keys(got).sort()).toEqual(["party.md", "pictures/old/map.png"]);
      expect(got["pictures/old/map.png"].equals(Buffer.from([1, 2, 3, 4]))).toBe(true);
      fs.rmSync(dir, { recursive: true, force: true });
    },
    60_000,
  );

  test(
    "Compress-Archive with subfolders (backslash names) is refused",
    () => {
      const dir = tempDir();
      const src = path.join(dir, "src");
      fs.mkdirSync(path.join(src, "pictures"), { recursive: true });
      fs.writeFileSync(path.join(src, "pictures", "a.png"), "x");
      const out = path.join(dir, "out.zip");
      execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Compress-Archive -Path '${src}\\*' -DestinationPath '${out}'`]);
      const buf = fs.readFileSync(out);
      if (buf.includes(Buffer.from("pictures\\a.png"))) refuses(buf);
      else expect(readZip(buf).map((e) => e.name)).toEqual(["pictures/a.png"]);
      fs.rmSync(dir, { recursive: true, force: true });
    },
    60_000,
  );
});
