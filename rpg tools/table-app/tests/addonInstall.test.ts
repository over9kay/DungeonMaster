import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { hasNvidia, installAddon, voiceUrl, type InstallDeps } from "../server/addons/install.ts";
import { locateAddon } from "../server/addons/locate.ts";

let tmp: string;
let program: string;
let addons: string;
let runs: string[][];
let downloads: string[];
let steps: string[];

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "table-addon-"));
  program = path.join(tmp, "program");
  addons = path.join(tmp, "addons");
  fs.mkdirSync(path.join(program, "speech", "voices"), { recursive: true });
  for (const v of ["de_DE-karlsson-low", "en_GB-alan-medium"]) fs.writeFileSync(path.join(program, "speech", "voices", `${v}.onnx.json`), "{}");
  fs.mkdirSync(path.join(program, "tools"), { recursive: true });
  fs.writeFileSync(path.join(program, "tools", "uv.exe"), "");
  runs = [];
  downloads = [];
  steps = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

function deps(over: Partial<InstallDeps> = {}): InstallDeps {
  return {
    uv: path.join(program, "tools", "uv.exe"),
    addons,
    program,
    run: async (_cmd, args) => {
      runs.push(args);
      // uv venv makes the Python the later steps use.
      if (args[0] === "venv") {
        fs.mkdirSync(path.join(args[1], "Scripts"), { recursive: true });
        fs.writeFileSync(path.join(args[1], "Scripts", "python.exe"), "");
      }
      return { code: 0, output: "" };
    },
    download: async (url, file) => {
      downloads.push(url);
      fs.writeFileSync(file, "ONNX");
    },
    onStep: (text) => steps.push(text),
    ...over,
  };
}

test("speech: Python, its own place, the software, the two voices, then the marker", async () => {
  await installAddon("speech", deps());
  const py = path.win32.join(addons, "speech", "venv", "Scripts", "python.exe");
  expect(runs).toEqual([
    ["python", "install", "3.12"],
    ["venv", path.win32.join(addons, "speech", "venv"), "--python", "3.12"],
    ["pip", "install", "--python", py, "-r", path.win32.join(program, "speech", "requirements.txt")],
  ]);
  expect(downloads).toEqual([
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/karlsson/low/de_DE-karlsson-low.onnx",
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alan/medium/en_GB-alan-medium.onnx",
  ]);
  expect(fs.existsSync(path.join(addons, "speech", "voices", "en_GB-alan-medium.onnx.json"))).toBe(true);
  expect(steps).toEqual(["Getting Python", "Making the add-on's own place", "Installing the software", "Downloading the two standard voices"]);
  expect(locateAddon("speech", { addons, program })?.where).toBe("addon");
});

test("pictures: PyTorch for the graphics card comes first, and no voices", async () => {
  await installAddon("pictures", deps());
  const py = path.win32.join(addons, "pictures", "venv", "Scripts", "python.exe");
  expect(runs[2]).toEqual(["pip", "install", "--python", py, "torch==2.6.0", "--index-url", "https://download.pytorch.org/whl/cu124"]);
  expect(runs[3]).toEqual(["pip", "install", "--python", py, "-r", path.win32.join(program, "pictures-local", "requirements.txt")]);
  expect(downloads).toEqual([]);
  expect(locateAddon("pictures", { addons, program })?.where).toBe("addon");
});

test("uv keeps its Python and cache beside the add-ons and never uses a Python of the PC", async () => {
  let env: Record<string, string> = {};
  await installAddon("speech", deps({ run: async (cmd, args, e) => ((env = e), deps().run(cmd, args, e)) }));
  expect(env).toEqual({
    UV_PYTHON_INSTALL_DIR: path.win32.join(addons, "python"),
    UV_CACHE_DIR: path.win32.join(addons, "cache"),
    UV_PYTHON_PREFERENCE: "only-managed",
    UV_NO_CONFIG: "1",
  });
});

test("a step that fails leaves no marker and says which step, plainly", async () => {
  const failing = deps({ run: async (cmd, args, e) => (args[0] === "pip" ? { code: 1, output: "network down" } : deps().run(cmd, args, e)) });
  await expect(installAddon("speech", failing)).rejects.toThrow("Installing the software did not work. Check the internet connection and try again");
  expect(fs.existsSync(path.join(addons, "speech", "installed.json"))).toBe(false);
  expect(locateAddon("speech", { addons, program })).toBeNull();
});

test("a failed download fails the install too", async () => {
  const failing = deps({ download: async () => Promise.reject(new Error("timeout")) });
  await expect(installAddon("speech", failing)).rejects.toThrow("Downloading the two standard voices did not work");
  expect(locateAddon("speech", { addons, program })).toBeNull();
});

test("an unfinished folder from last time is cleared before installing again", async () => {
  fs.mkdirSync(path.join(addons, "speech", "leftover"), { recursive: true });
  await installAddon("speech", deps());
  expect(fs.existsSync(path.join(addons, "speech", "leftover"))).toBe(false);
});

test("without uv.exe nothing is started and the reason is plain", async () => {
  fs.rmSync(path.join(program, "tools", "uv.exe"));
  await expect(installAddon("speech", deps())).rejects.toThrow("The installer tool (uv.exe) is missing");
  expect(runs).toEqual([]);
});

test("Piper voice names become their download address", () => {
  expect(voiceUrl("de_DE-thorsten-high")).toBe("https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/thorsten/high/de_DE-thorsten-high.onnx");
  expect(voiceUrl("en_GB-northern_english_male-medium")).toBe(
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/northern_english_male/medium/en_GB-northern_english_male-medium.onnx",
  );
  expect(() => voiceUrl("../../evil")).toThrow();
});

test("an NVIDIA card is recognised by its driver's nvidia-smi.exe", () => {
  expect(hasNvidia((p) => p === "C:\\Windows\\System32\\nvidia-smi.exe", "C:\\Windows")).toBe(true);
  expect(hasNvidia(() => false, "C:\\Windows")).toBe(false);
});
