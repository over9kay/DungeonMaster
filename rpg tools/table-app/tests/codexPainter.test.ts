import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { CodexPainter, type CodexRun } from "../server/pictures/codexPainter.ts";

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(2000, 1)]);

function setup(over: { installed?: boolean; result?: Partial<CodexRun>; writes?: boolean } = {}) {
  const runs: { args: string[]; cwd: string; timeoutMs: number; files: string[] }[] = [];
  const temps: string[] = [];
  const painter = new CodexPainter({
    bin: "C:\\app\\node_modules\\@openai\\codex\\bin\\codex.js",
    deps: {
      exists: (f) => (f.endsWith("codex.js") ? (over.installed ?? true) : fs.existsSync(f)),
      makeTemp: () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "codex-test-"));
        temps.push(dir);
        return dir;
      },
      run: async (args, cwd, timeoutMs) => {
        runs.push({ args, cwd, timeoutMs, files: fs.readdirSync(cwd) });
        if (over.writes ?? true) fs.writeFileSync(path.join(cwd, "picture.png"), PNG);
        return { code: 0, output: "", timedOut: false, ...over.result };
      },
    },
  });
  return { painter, runs, temps };
}
const req = { prompt: "A giant serpent rears out of a pool.", width: 1280, height: 768, references: [] as Buffer[] };

test("it asks Codex for one picture in a folder of its own and returns it", async () => {
  const t = setup();
  const out = await t.painter.generate(req);
  expect(Buffer.compare(out, PNG)).toBe(0);
  const { args, cwd } = t.runs[0];
  expect(args.slice(0, 6)).toEqual(["exec", "--skip-git-repo-check", "-C", cwd, "--sandbox", "workspace-write"]);
  // The description comes after "--", so it can never be read as an option.
  expect(args.at(-2)).toBe("--");
  expect(args.at(-1)).toContain("A giant serpent rears out of a pool.");
  expect(args.at(-1)).toContain("wide, landscape format");
  expect(args.at(-1)).toContain("picture.png");
  expect(t.runs[0].timeoutMs).toBeGreaterThan(120_000);
  // The folder is cleared away afterwards.
  expect(fs.existsSync(t.temps[0])).toBe(false);
});

test("hero portraits are handed over as attached images", async () => {
  const t = setup();
  await t.painter.generate({ ...req, width: 768, height: 1280, references: [Buffer.from("one"), Buffer.from("two")] });
  const { args, files } = t.runs[0];
  expect(args.filter((a) => a === "-i")).toHaveLength(2);
  expect(files.sort()).toEqual(["reference-1.jpg", "reference-2.jpg"]);
  expect(args.at(-1)).toContain("tall, portrait format");
  expect(args.at(-1)).toContain("image 1 is the first attached image");
});

test("failures are said in plain words, and the folder is always cleared away", async () => {
  const fails = async (over: Parameters<typeof setup>[0]) => {
    const t = setup({ writes: false, ...over });
    const err = await t.painter.generate(req).catch((e) => e);
    expect(t.temps.every((d) => !fs.existsSync(d))).toBe(true);
    return String(err.message);
  };
  expect(await fails({ result: { timedOut: true } })).toBe("The ChatGPT painter took too long.");
  expect(await fails({ result: { code: 1, output: "You have hit your usage limit. Try again in 3 hours." } })).toBe("ChatGPT's allowance is used up for now.");
  expect(await fails({ result: { code: 1, output: "Not logged in. Run codex login." } })).toContain("not signed in");
  expect(await fails({ result: { code: 1, output: "something odd" } })).toBe("The ChatGPT painter could not paint this picture.");
  const none = setup({ installed: false });
  await expect(none.painter.generate(req)).rejects.toThrow("not installed");
  expect(none.runs).toHaveLength(0);
});
