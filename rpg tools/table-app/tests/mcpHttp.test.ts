import { afterEach, expect, test } from "vitest";
import { LoopbackMcp } from "../server/tools/mcpHttp.ts";
import { tableToolList } from "../server/tools/tableTools.ts";

// The Table's tools over its loopback MCP server, as Google's Antigravity CLI reaches them.

const servers: LoopbackMcp[] = [];
afterEach(async () => {
  for (const s of servers.splice(0)) await s.stop();
});

async function start() {
  const rolls: unknown[] = [];
  const sounds: unknown[] = [];
  const mcp = new LoopbackMcp("table", tableToolList({ onRoll: (r) => rolls.push(r), scene: (s) => sounds.push(s) }));
  servers.push(mcp);
  await mcp.start();
  const where = mcp.address!;
  const auth = { [where.headers[0].name]: where.headers[0].value };
  const post = (body: unknown, headers: Record<string, string> = auth) =>
    fetch(where.url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  return { mcp, where, post, rolls, sounds };
}

test("it listens on this PC's loopback address only, and answers only a caller with its secret", async () => {
  const { where, post } = await start();
  expect(where.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/);
  expect((await post({ jsonrpc: "2.0", id: 1, method: "tools/list" }, {})).status).toBe(401);
  expect((await post({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { Authorization: "Bearer nope" })).status).toBe(401);
  expect((await fetch(where.url, { headers: { Authorization: where.headers[0].value } })).status).toBe(405);
});

test("initialize, tools/list and tools/call speak MCP", async () => {
  const { post, rolls, sounds } = await start();
  const init = await (await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "agy" } } })).json();
  expect(init.result.protocolVersion).toBe("2025-06-18");
  expect(init.result.capabilities.tools).toBeDefined();
  expect((await post({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);

  const list = await (await post({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json();
  const names = list.result.tools.map((t: any) => t.name);
  expect(names).toEqual(["roll_dice", "set_sound"]);
  const roll = list.result.tools[0];
  expect(roll.inputSchema.type).toBe("object");
  expect(roll.inputSchema.required).toEqual(expect.arrayContaining(["count", "sides"]));
  expect(roll.inputSchema.$schema).toBeUndefined();

  const rolled = await (await post({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "roll_dice", arguments: { count: 1, sides: 6, for: "Trap" } } })).json();
  expect(rolled.result.isError).toBeUndefined();
  expect(rolled.result.content[0].text).toMatch(/1d6/);
  expect(rolls).toHaveLength(1);

  const bad = await (await post({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "roll_dice", arguments: { count: 99, sides: 6 } } })).json();
  expect(bad.result.isError).toBe(true);
  expect(rolls).toHaveLength(1);

  const quiet = await (await post({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "set_sound", arguments: { scene: "none" } } })).json();
  expect(quiet.result.content[0].text).toBe("Background sound off.");
  expect(sounds).toEqual([null]);

  const unknown = await (await post({ jsonrpc: "2.0", id: 6, method: "nope" })).json();
  expect(unknown.error.code).toBe(-32601);
  expect((await post("not json" as unknown)).status).toBe(200);
});

test("a stopped server is gone", async () => {
  const { mcp, where } = await start();
  await mcp.stop();
  expect(mcp.address).toBeNull();
  await expect(fetch(where.url, { method: "POST", headers: { Authorization: where.headers[0].value }, body: "{}" })).rejects.toThrow();
});
