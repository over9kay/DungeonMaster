// A campaign's world.md: the world as the table made it up, shown to the players behind a button.
import fs from "node:fs";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { readWorld, WORLD_CUT, WORLD_MAX } from "../server/saga/worldFile.ts";
import { applyServer, initialState } from "../web/store.ts";
import { last, makeTable, resetTable, root, SAGA, sent, start } from "./helpers/tableHelpers.ts";

beforeEach(resetTable);
const file = () => path.join(root, SAGA, "world.md");

test("the file is read as written; none, or an empty one, is no world", () => {
  expect(readWorld(path.join(root, SAGA))).toBeNull();
  fs.writeFileSync(file(), "  \r\n\n");
  expect(readWorld(path.join(root, SAGA))).toBeNull();
  fs.writeFileSync(file(), "﻿# The Drowned Coast\n\n- **The Tide Court rules the harbours**\n");
  expect(readWorld(path.join(root, SAGA))).toBe("# The Drowned Coast\n\n- **The Tide Court rules the harbours**");
  fs.writeFileSync(file(), "x".repeat(WORLD_MAX + 10));
  expect(readWorld(path.join(root, SAGA))).toBe("x".repeat(WORLD_MAX) + WORLD_CUT);
});

test("an evening carries the world, and the windows are told when the Game Master writes it", async () => {
  const table = makeTable();
  await table.handle(start());
  expect((table.snapshot() as { world?: string | null }).world).toBeNull();
  let ui = applyServer(initialState, table.snapshot());
  expect(ui.world).toBeNull();

  fs.writeFileSync(file(), "# The Drowned Coast\n");
  sent.length = 0;
  table.onWorldFileChanged();
  expect(last("world")).toEqual({ type: "world", world: "# The Drowned Coast" });
  ui = applyServer(ui, last("world")!);
  expect(ui.world).toBe("# The Drowned Coast");
  expect((table.snapshot() as { world?: string | null }).world).toBe("# The Drowned Coast");

  fs.rmSync(file());
  table.onWorldFileChanged();
  expect(applyServer(ui, last("world")!).world).toBeNull();
});
