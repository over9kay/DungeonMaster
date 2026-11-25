// Throwaway trial: does the Agent SDK start with the existing login and load the GM skill?
import { query } from "@anthropic-ai/claude-agent-sdk";
import fs from "node:fs";
import path from "node:path";

delete process.env.ANTHROPIC_API_KEY;
const PROJECT_ROOT = "C:\\AIProjects\\BarbariansOfLemuria";
const outDir = path.join(import.meta.dirname, "out");
fs.mkdirSync(outDir, { recursive: true });
const log = fs.createWriteStream(path.join(outDir, "engine-trial.log"));

async function run(prompt: string, extra: Record<string, unknown>): Promise<string | undefined> {
  let sessionId: string | undefined;
  const q = query({
    prompt,
    options: {
      cwd: PROJECT_ROOT,
      settingSources: ["user", "project"],
      includePartialMessages: true,
      allowedTools: ["Skill", "Read", "Glob", "Grep"],
      ...extra,
    },
  });
  for await (const m of q as AsyncIterable<any>) {
    log.write(JSON.stringify(m) + "\n");
    if (m.session_id) sessionId = m.session_id;
    if (m.type === "system" && m.subtype === "init") {
      console.log("\n[init] apiKeySource:", m.apiKeySource, "model:", m.model);
      console.log("[init] skills:", JSON.stringify(m.skills));
      console.log("[init] plugins:", JSON.stringify(m.plugins?.map((p: any) => p.name)));
      console.log("[init] tools:", m.tools?.length);
    }
    if (m.type === "stream_event" && m.event?.type === "content_block_delta" && m.event.delta?.type === "text_delta") {
      process.stdout.write(m.event.delta.text);
    }
    if (m.type === "result") console.log("\n[result]", m.subtype, m.is_error ? JSON.stringify(m).slice(0, 600) : "");
  }
  return sessionId;
}

const mode = process.argv[2] ?? "main";
try {
  if (mode === "error") {
    await run("hello", { model: "no-such-model" });
  } else {
    const sid = await run(
      "Which skills do you have for Barbarians of Lemuria? Then, using that skill's rules summary, tell me in two sentences what a Task Roll is. Do not start a session.",
      {},
    );
    console.log("\n--- resume", sid);
    await run("What did I just ask you?", { resume: sid });
  }
} catch (e) {
  console.log("\n[thrown]", String(e));
}
log.end();
