import { randomBytes, timingSafeEqual } from "node:crypto";
import http from "node:http";
import { z } from "zod";
import type { SdkMcpToolDefinition } from "@anthropic-ai/claude-agent-sdk";

// The Table's tools for a Game Master that runs as a program of its own (Google's Antigravity CLI): a small MCP server
// (JSON-RPC over HTTP) on this PC's loopback address only, on a port of its own, which answers only a caller that
// brings its secret. The tools are the same as Claude's (tableTools.ts) plus the file tools (fileTools.ts).

const MAX_BODY = 4 * 1024 * 1024;
/** The MCP versions this server speaks; it answers in the caller's when it knows it. */
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

type Tool = SdkMcpToolDefinition<any>;
type CallResult = { content: unknown[]; isError?: boolean };

function sameSecret(expected: string, given: unknown): boolean {
  if (typeof given !== "string") return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** A tool's arguments as JSON Schema, for tools/list. */
function schemaOf(t: Tool): Record<string, unknown> {
  const schema = z.toJSONSchema(z.object(t.inputSchema), { io: "input", unrepresentable: "any" }) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}

/** One call: the arguments are checked exactly as Claude's own tool server checks them, then the tool runs. */
export async function callTool(tools: Tool[], name: unknown, args: unknown): Promise<CallResult> {
  const t = tools.find((x) => x.name === name);
  if (!t) return { content: [{ type: "text", text: `There is no tool called ${String(name)} at this table.` }], isError: true };
  const parsed = z.object(t.inputSchema).safeParse(args ?? {});
  if (!parsed.success) {
    const why = parsed.error.issues.map((i) => `${i.path.join(".") || "arguments"}: ${i.message}`).join("; ");
    return { content: [{ type: "text", text: `The arguments were not right: ${why}` }], isError: true };
  }
  try {
    const out = (await t.handler(parsed.data as never, {})) as CallResult;
    return { content: Array.isArray(out?.content) ? out.content : [], ...(out?.isError ? { isError: true } : {}) };
  } catch (e) {
    console.error(`The table tool ${t.name} failed:`, e);
    return { content: [{ type: "text", text: "That did not work at the table. Carry on with the story." }], isError: true };
  }
}

/** Answers one JSON-RPC message; null for a notification (nothing to answer). */
export async function answerMcp(tools: Tool[], msg: unknown, serverName: string): Promise<object | null> {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } };
  const { id, method, params } = msg as { id?: unknown; method?: unknown; params?: any };
  if (id === undefined || id === null) return null;
  if (typeof id !== "string" && typeof id !== "number") return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } };
  const result = (r: unknown) => ({ jsonrpc: "2.0", id, result: r });
  switch (method) {
    case "initialize": {
      const asked = typeof params?.protocolVersion === "string" ? params.protocolVersion : VERSIONS[0];
      return result({
        protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: serverName, version: "1.0.0" },
        instructions: "The tools of the table the Game Master plays at: dice, sound, pictures, maps, the fight on screen, and the campaign's files.",
      });
    }
    case "ping":
      return result({});
    case "tools/list":
      return result({ tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: schemaOf(t) })) });
    case "tools/call":
      return result(await callTool(tools, params?.name, params?.arguments));
    case "resources/list":
      return result({ resources: [] });
    case "prompts/list":
      return result({ prompts: [] });
    default:
      return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${String(method)}` } };
  }
}

/** The loopback server for one evening's GM. */
export class LoopbackMcp {
  readonly name: string;
  private readonly secret = randomBytes(24).toString("hex");
  private server: http.Server | null = null;
  private port: number | null = null;
  private tools: Tool[];

  constructor(name: string, tools: Tool[]) {
    this.name = name;
    this.tools = tools;
  }

  /** Where the GM's program reaches it, and the header it must bring. */
  get address(): { url: string; headers: { name: string; value: string }[] } | null {
    return this.port === null ? null : { url: `http://127.0.0.1:${this.port}/mcp`, headers: [{ name: "Authorization", value: `Bearer ${this.secret}` }] };
  }

  async start(): Promise<void> {
    if (this.server) return;
    const server = http.createServer((req, res) => void this.handle(req, res));
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      // Only this PC can reach it, and only on a port chosen afresh each time.
      server.listen(0, "127.0.0.1", () => {
        server.off("error", reject);
        resolve();
      });
    });
    const where = server.address();
    if (!where || typeof where === "string") {
      server.close();
      throw new Error("The table's tools could not be offered on this PC.");
    }
    this.server = server;
    this.port = where.port;
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    this.port = null;
    if (!server) return;
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  private async handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const send = (status: number, body?: unknown) => {
      if (res.writableEnded) return;
      if (body === undefined) return void res.writeHead(status).end();
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    // A web page in a browser could reach a loopback port too: without the secret nothing is answered.
    if (!sameSecret(`Bearer ${this.secret}`, req.headers.authorization)) return send(401, { error: "Unauthorized" });
    if (req.url !== "/mcp" && !req.url?.startsWith("/mcp?")) return send(404);
    if (req.method === "DELETE") return send(200);
    // No stream from the server: every answer comes with its request.
    if (req.method !== "POST") return send(405);
    let raw = "";
    try {
      raw = await new Promise<string>((resolve, reject) => {
        const parts: Buffer[] = [];
        let size = 0;
        req.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BODY) {
            reject(new Error("too large"));
            req.destroy();
            return;
          }
          parts.push(chunk);
        });
        req.on("end", () => resolve(Buffer.concat(parts).toString("utf8")));
        req.on("error", reject);
      });
    } catch {
      return send(413);
    }
    let msg: unknown;
    try {
      msg = raw ? JSON.parse(raw) : {};
    } catch {
      return send(400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    }
    if (Array.isArray(msg)) {
      const answers = (await Promise.all(msg.map((m) => answerMcp(this.tools, m, this.name)))).filter((a) => a !== null);
      return answers.length ? send(200, answers) : send(202);
    }
    const answer = await answerMcp(this.tools, msg, this.name);
    return answer === null ? send(202) : send(200, answer);
  }
}
