import fs from "node:fs";
import path from "node:path";
import type { AddonLicence } from "../../shared/protocol.ts";
import { CODE_FOLDER, MARKER, addonDir, type AddonId } from "./locate.ts";

const win = path.win32;

export interface AddonSpec {
  id: AddonId;
  label: string;
  /** About how much is downloaded, in plain words. */
  size: string;
  /** Offered only with an NVIDIA graphics card. */
  needsNvidia: boolean;
  /** The terms of what is downloaded (checked against the original sources on 2026-11-28). */
  licences: AddonLicence[];
}

export const ADDONS: Record<AddonId, AddonSpec> = {
  speech: {
    id: "speech",
    label: "Listening and the standard voices",
    size: "about 3 GB",
    needsNvidia: false,
    licences: [
      { part: "Whisper speech recognition (OpenAI, via faster-whisper)", terms: "MIT licence: free for any use.", url: "https://huggingface.co/mobiuslabsgmbh/faster-whisper-large-v3-turbo" },
      { part: "Piper voice engine", terms: "GPL-3.0 licence: free for any use.", url: "https://github.com/OHF-Voice/piper1-gpl/blob/main/COPYING" },
      {
        part: "The two standard voices (Karlsson, German; Alan, English)",
        terms: "Their terms are unclear: the sources only clearly allow private use at home, not commercial use. Credit: M-AILABS, Mycroft AI.",
        url: "https://huggingface.co/rhasspy/piper-voices",
      },
      { part: "NVIDIA graphics-card libraries", terms: "Under NVIDIA's own terms, for use on this PC.", url: "https://docs.nvidia.com/cuda/eula/index.html" },
    ],
  },
  pictures: {
    id: "pictures",
    label: "Pictures on this PC",
    size: "about 5 GB, and about 7 GB more with the first picture",
    needsNvidia: true,
    licences: [
      {
        part: "SDXL-Turbo picture model (powered by Stability AI)",
        terms: "Stability AI Community License: free for personal and non-commercial use; commercial use only under Stability AI's own conditions.",
        url: "https://huggingface.co/stabilityai/sdxl-turbo/blob/main/LICENSE.md",
      },
      { part: "PyTorch", terms: "BSD-3-Clause licence: free for any use.", url: "https://github.com/pytorch/pytorch/blob/v2.6.0/LICENSE" },
      { part: "Diffusers and Transformers (Hugging Face)", terms: "Apache 2.0 licence: free for any use.", url: "https://github.com/huggingface/diffusers/blob/main/LICENSE" },
      { part: "NVIDIA graphics-card libraries", terms: "Under NVIDIA's own terms, for use on this PC.", url: "https://docs.nvidia.com/cuda/eula/index.html" },
    ],
  },
};

/** The voices a new speech install starts with. Others can be added to its voices folder. */
export const DEFAULT_VOICES = ["de_DE-karlsson-low", "en_GB-alan-medium"];
const PYTHON = "3.12";
const TORCH = ["torch==2.6.0", "--index-url", "https://download.pytorch.org/whl/cu124"];

/** Where a Piper voice is downloaded from (the Piper voices collection on Hugging Face). */
export function voiceUrl(name: string): string {
  const m = /^(([a-z]{2})_[A-Z]{2})-(.+)-(x_low|low|medium|high)$/.exec(name);
  if (!m) throw new Error(`not a Piper voice name: ${name}`);
  const [, locale, lang, speaker, quality] = m;
  return `https://huggingface.co/rhasspy/piper-voices/resolve/main/${lang}/${locale}/${speaker}/${quality}/${name}.onnx`;
}

/** An install that did not work, in a sentence for the players. */
export class InstallError extends Error {}

export interface RunResult {
  code: number | null;
  output: string;
}

export interface InstallDeps {
  /** uv.exe, which fetches Python and the packages. */
  uv: string;
  addons: string;
  program: string;
  run: (command: string, args: string[], env: Record<string, string>) => Promise<RunResult>;
  download: (url: string, file: string) => Promise<void>;
  /** One step begins: its text, its number and how many there are. */
  onStep: (text: string, n: number, total: number) => void;
  exists?: (p: string) => boolean;
}

/** True when this PC has an NVIDIA graphics card (its driver puts nvidia-smi.exe into System32). */
export function hasNvidia(exists: (p: string) => boolean = fs.existsSync, systemRoot = process.env.SystemRoot || "C:\\Windows"): boolean {
  return exists(win.join(systemRoot, "System32", "nvidia-smi.exe"));
}

/**
 * Installs an add-on into its own folder. Whatever was there unfinished is cleared first, and the
 * marker that makes it count as installed is written only at the very end.
 */
export async function installAddon(id: AddonId, deps: InstallDeps): Promise<void> {
  const exists = deps.exists ?? fs.existsSync;
  if (!exists(deps.uv)) throw new InstallError("The installer tool (uv.exe) is missing from the Table's program folder.");
  const dir = addonDir(deps.addons, id);
  const venv = win.join(dir, "venv");
  const python = win.join(venv, "Scripts", "python.exe");
  const codeDir = win.join(deps.program, CODE_FOLDER[id]);
  // uv keeps its own Python and its download cache beside the add-ons, never anywhere else.
  const env = {
    UV_PYTHON_INSTALL_DIR: win.join(deps.addons, "python"),
    UV_CACHE_DIR: win.join(deps.addons, "cache"),
    UV_PYTHON_PREFERENCE: "only-managed",
    UV_NO_CONFIG: "1",
  };

  const steps: [string, () => Promise<void>][] = [
    ["Getting Python", () => uv(["python", "install", PYTHON])],
    ["Making the add-on's own place", () => uv(["venv", venv, "--python", PYTHON])],
    ...(id === "pictures" ? [["Installing PyTorch for the graphics card (the biggest part)", () => uv(["pip", "install", "--python", python, ...TORCH])] as [string, () => Promise<void>]] : []),
    ["Installing the software", () => uv(["pip", "install", "--python", python, "-r", win.join(codeDir, "requirements.txt")])],
    ...(id === "speech" ? [["Downloading the two standard voices", downloadVoices] as [string, () => Promise<void>]] : []),
  ];

  async function uv(args: string[]): Promise<void> {
    const result = await deps.run(deps.uv, args, env);
    if (result.code !== 0) {
      console.error(`uv ${args.join(" ")} ended with ${result.code}:\n${result.output.slice(-4000)}`);
      throw new InstallError("");
    }
  }
  async function downloadVoices(): Promise<void> {
    const voices = win.join(dir, "voices");
    fs.mkdirSync(voices, { recursive: true });
    for (const name of DEFAULT_VOICES) {
      await deps.download(voiceUrl(name), win.join(voices, `${name}.onnx`));
      // The small description of each voice comes with the program.
      fs.copyFileSync(win.join(codeDir, "voices", `${name}.onnx.json`), win.join(voices, `${name}.onnx.json`));
    }
  }

  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const [n, [text, step]] of steps.entries()) {
    deps.onStep(text, n + 1, steps.length);
    try {
      await step();
    } catch (e) {
      if (e instanceof InstallError && e.message) throw e;
      if (!(e instanceof InstallError)) console.error(`${text} failed:`, e);
      throw new InstallError(`${text} did not work. Check the internet connection and try again; details are in the Table's log.`);
    }
  }
  fs.writeFileSync(win.join(dir, MARKER), JSON.stringify({ installed: new Date().toISOString(), python: PYTHON }, null, 2) + "\n");
}
