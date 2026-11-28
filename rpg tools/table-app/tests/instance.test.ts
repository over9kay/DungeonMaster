import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { acquireInstance, instancePipe, listenOnPort } from "../server/instance.ts";

test("the first Table takes the pipe; a second one while it runs does not; after it ends, the next one may", async () => {
  const pipe = instancePipe(fs.mkdtempSync(path.join(os.tmpdir(), "table-lock-")));
  const release = await acquireInstance(pipe);
  expect(release).toBeTypeOf("function");
  expect(await acquireInstance(pipe)).toBeNull();
  release!();
  await new Promise((r) => setTimeout(r, 50));
  const again = await acquireInstance(pipe);
  expect(again).toBeTypeOf("function");
  again!();
});

test("each data folder has its own pipe, the same however the folder is spelled", () => {
  expect(instancePipe("C:\\Data\\A")).toBe(instancePipe("c:\\data\\a\\"));
  expect(instancePipe("C:\\Data\\A")).not.toBe(instancePipe("C:\\Data\\B"));
  expect(instancePipe("C:\\Data\\A")).toMatch(/^\\\\\.\\pipe\\lemuria-table-[0-9a-f]{16}$/);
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
