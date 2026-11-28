import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { acquireLock, listenOnPort, releaseLock } from "../server/instance.ts";

let file: string;
beforeEach(() => {
  file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "table-lock-")), "table.lock");
});

test("the first Table takes the lock; a second one while it runs does not", () => {
  const alive = (pid: number) => pid === 100;
  expect(acquireLock(file, 100, alive)).toBe(true);
  expect(fs.readFileSync(file, "utf8").trim()).toBe("100");
  expect(acquireLock(file, 200, alive)).toBe(false);
  expect(fs.readFileSync(file, "utf8").trim()).toBe("100");
});

test("a lock left behind by a Table that is no longer running is taken over", () => {
  fs.writeFileSync(file, "100\n");
  expect(acquireLock(file, 200, () => false)).toBe(true);
  expect(fs.readFileSync(file, "utf8").trim()).toBe("200");
});

test("a lock file with rubbish in it is taken over", () => {
  fs.writeFileSync(file, "not a number");
  expect(acquireLock(file, 200, () => true)).toBe(true);
});

test("the same process may take its own lock again", () => {
  expect(acquireLock(file, 100, () => true)).toBe(true);
  expect(acquireLock(file, 100, () => true)).toBe(true);
});

test("releasing removes only our own lock", () => {
  fs.writeFileSync(file, "100\n");
  releaseLock(file, 200);
  expect(fs.existsSync(file)).toBe(true);
  releaseLock(file, 100);
  expect(fs.existsSync(file)).toBe(false);
  expect(() => releaseLock(file, 100)).not.toThrow();
});

test("the Table listens on its usual port, and on another free one when that is taken", async () => {
  const blocker = http.createServer();
  const taken: number = await new Promise((resolve) => blocker.listen(0, "127.0.0.1", () => resolve((blocker.address() as any).port)));
  const a = http.createServer();
  expect(await listenOnPort(a, taken)).not.toBe(taken);
  const free = (a.address() as any).port;
  a.close();
  const b = http.createServer();
  await new Promise((r) => setTimeout(r, 50));
  expect(await listenOnPort(b, free)).toBe(free);
  b.close();
  blocker.close();
});
