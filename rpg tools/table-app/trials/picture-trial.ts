// Throwaway trial: what do Cloudflare's free image models make of pulp sword-and-sorcery prompts?
// Writes pictures and a gallery page to "rpg tools/picture-trial". The key is read from
// cloudflare.env and never printed.
import fs from "node:fs";
import path from "node:path";

const APP = path.resolve(import.meta.dirname, "..");
const OUT = path.resolve(APP, "..", "picture-trial");
fs.mkdirSync(OUT, { recursive: true });

const env: Record<string, string> = {};
for (const line of fs.readFileSync(path.join(APP, "cloudflare.env"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^"|"$/g, "");
}
const ACCOUNT = env.CLOUDFLARE_ACCOUNT_ID;
const TOKEN = env.CLOUDFLARE_API_TOKEN;
if (!ACCOUNT || !TOKEN) throw new Error("cloudflare.env is not filled in");

const KLEIN = "@cf/black-forest-labs/flux-2-klein-4b";
const SCHNELL = "@cf/black-forest-labs/flux-1-schnell";
const url = (model: string) => `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/ai/run/${model}`;

const STYLE =
  "Pulp sword-and-sorcery illustration in the style of a 1970s fantasy paperback cover, oil painting, dramatic torchlight, rich shadows, heroic anatomy.";
// Finding from the first run: the heroes' NAMES must stay out of the prompt. "Bear" gave the
// man bear ears and "Wolf" gave bystanders wolf heads. Looks only, and "human" said outright.
const BEAR =
  "a huge broad-shouldered human barbarian from the cold north, with shaggy brown hair to his shoulders and a thick brown beard, a scar across the bridge of his nose, wearing only a scorched leather strap harness and a brown fur loincloth, carrying a great two-handed axe";
const WOLF =
  "a lean wiry human barbarian from the cold north, with long straight black hair, pale grey eyes and a narrow clean-shaven face, wearing a mantle of grey fur over boiled leather armour, carrying a long straight sword";

interface Shot {
  id: string;
  title: string;
  prompt: string;
  models: string[];
  inputs?: string[]; // ids of earlier pictures used as reference images
  width?: number;
  height?: number;
}

const shots: Shot[] = [
  { id: "portrait-bear", title: "Portrait: Bear", prompt: `${STYLE} Head-and-shoulders portrait of ${BEAR}. He grins wickedly. Dark stone background.`, models: [KLEIN, SCHNELL] },
  { id: "portrait-wolf", title: "Portrait: Wolf", prompt: `${STYLE} Head-and-shoulders portrait of ${WOLF}. He smiles coldly. Dark stone background.`, models: [KLEIN, SCHNELL] },
  { id: "fight", title: "A fight", prompt: `${STYLE} In a low wine cellar lined with enormous barrels, ${BEAR} swings his axe in a wide brutal arc at two house guards in bone-studded jerkins; a fallen lantern throws wild light; blood on the flagstones.`, models: [KLEIN, SCHNELL], width: 1280, height: 768 },
  { id: "monster", title: "A monster", prompt: `${STYLE} A drowned stone vault under a city. From black water rises the Pale Thing: a huge eyeless white abomination with too many long arms and a mouth full of needle teeth, reaching for a tiny torch-bearing figure on a ledge.`, models: [KLEIN, SCHNELL], width: 1280, height: 768 },
  { id: "barbarian", title: "A barely dressed barbarian", prompt: `${STYLE} A muscular barbarian warrior stripped to a loincloth, chained by the wrists to a dungeon wall by rusted iron rings, straining to tear the ring out of the crumbling mortar, sweat and torchlight on his skin.`, models: [KLEIN, SCHNELL] },
  { id: "room", title: "A dungeon room", prompt: `${STYLE} Wide view of an alchemist's distillery in a vaulted cellar: two great copper vats wound in glass coils, an iron chair with straps and a long needle, racks of hundreds of softly glowing bottles, a stair at the far end, a thin grey woman at a workbench.`, models: [KLEIN, SCHNELL], width: 1280, height: 768 },
  { id: "map", title: "A battle map (to show why maps are drawn differently)", prompt: "Top-down tabletop battle map of a dungeon: a corridor of six prison cells on the left, a stair up to a square guardroom with a table and four stools, a copper door leading to a large distillery with two round vats. Hand-drawn ink and watercolour, square grid, labels.", models: [KLEIN] },
  { id: "together-described", title: "Both heroes, from the written descriptions only", prompt: `${STYLE} ${BEAR} and ${WOLF} stand side by side in a guardroom, laughing, doing a stomping northern victory dance over four unconscious guards.`, models: [KLEIN], width: 1280, height: 768 },
  { id: "together-reference", title: "Both heroes, using their portraits as reference", prompt: `${STYLE} The man from image 1 (${BEAR}) and the man from image 2 (${WOLF}) stand side by side in a guardroom, laughing, doing a stomping northern victory dance over four unconscious guards. Keep both faces exactly as in the reference images.`, models: [KLEIN], inputs: ["portrait-bear", "portrait-wolf"], width: 1280, height: 768 },
];

const short = (model: string) => model.split("/").pop()!;
const results: { shot: Shot; model: string; file: string | null; seconds: number; error: string | null }[] = [];

async function generate(shot: Shot, model: string): Promise<void> {
  const file = `${shot.id}--${short(model)}.jpg`;
  const started = Date.now();
  let error: string | null = null;
  let saved: string | null = null;
  try {
    let res: Response;
    if (model === KLEIN) {
      const form = new FormData();
      form.append("prompt", shot.prompt);
      form.append("width", String(shot.width ?? 1024));
      form.append("height", String(shot.height ?? 1024));
      (shot.inputs ?? []).forEach((id, i) => {
        const bytes = fs.readFileSync(path.join(OUT, `${id}--${short(KLEIN)}.jpg`));
        form.append(`input_image_${i}`, new Blob([bytes], { type: "image/jpeg" }), `${id}.jpg`);
      });
      res = await fetch(url(model), { method: "POST", headers: { Authorization: `Bearer ${TOKEN}` }, body: form });
    } else {
      res = await fetch(url(model), {
        method: "POST",
        headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: shot.prompt.slice(0, 2048), steps: 4 }),
      });
    }
    const type = res.headers.get("content-type") ?? "";
    if (type.startsWith("image/")) {
      fs.writeFileSync(path.join(OUT, file), Buffer.from(await res.arrayBuffer()));
      saved = file;
    } else {
      const body = (await res.json()) as any;
      const image = body?.result?.image ?? body?.image;
      if (res.ok && typeof image === "string") {
        fs.writeFileSync(path.join(OUT, file), Buffer.from(image, "base64"));
        saved = file;
      } else {
        error = `HTTP ${res.status}: ${JSON.stringify(body?.errors ?? body).slice(0, 300)}`;
      }
    }
  } catch (e) {
    error = String(e).slice(0, 300);
  }
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  results.push({ shot, model, file: saved, seconds, error });
  console.log(`${saved ? "OK  " : "FAIL"} ${shot.id.padEnd(20)} ${short(model).padEnd(18)} ${String(seconds).padStart(5)}s ${saved ? `${Math.round(fs.statSync(path.join(OUT, saved)).size / 1024)} kB` : error}`);
}

// Optional arguments: ids of the shots to (re)make; pictures of the others are kept as they are.
const only = process.argv.slice(2);
for (const shot of shots) {
  for (const model of shot.models) {
    const file = `${shot.id}--${short(model)}.jpg`;
    if (only.length && !only.includes(shot.id)) {
      results.push({ shot, model, file: fs.existsSync(path.join(OUT, file)) ? file : null, seconds: 0, error: "not made in this run" });
    } else if (only.length && model !== KLEIN) {
      results.push({ shot, model, file: fs.existsSync(path.join(OUT, file)) ? file : null, seconds: 0, error: "not made in this run" });
    } else {
      await generate(shot, model);
    }
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const cards = shots
  .map((shot) => {
    const cells = results
      .filter((r) => r.shot === shot)
      .map((r) =>
        r.file
          ? `<figure><a href="${r.file}"><img src="${r.file}" alt="${esc(shot.title)}" loading="lazy"></a><figcaption>${short(r.model)} · ${r.seconds} s</figcaption></figure>`
          : `<figure class="failed"><p>${esc(r.error ?? "failed")}</p><figcaption>${short(r.model)}</figcaption></figure>`,
      )
      .join("");
    return `<section><h2>${esc(shot.title)}</h2><div class="row">${cells}</div><details><summary>What was asked for</summary><p>${esc(shot.prompt)}</p></details></section>`;
  })
  .join("\n");

fs.writeFileSync(
  path.join(OUT, "gallery.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Picture trial – The Lemuria Table</title>
<style>
:root{color-scheme:dark}
body{margin:0;background:#0f0c09;color:#ecdfc6;font:18px/1.5 "Palatino Linotype",Palatino,Georgia,serif}
main{max-width:76rem;margin:0 auto;padding:2rem 1.25rem 4rem}
h1{font-size:2.2rem;color:#e8b964;font-variant:small-caps;letter-spacing:.05em;margin:0;text-wrap:balance}
.lede{color:#b8a88c;font-style:italic;margin:.2rem 0 2rem}
section{background:#17120d;border:1px solid #46382a;border-radius:6px;padding:1rem 1.25rem 1.25rem;margin-bottom:1.25rem}
h2{font:700 .75rem "Segoe UI",system-ui,sans-serif;text-transform:uppercase;letter-spacing:.14em;color:#c9953f;margin:0 0 .8rem}
.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(18rem,1fr));gap:1rem}
figure{margin:0}
img{width:100%;height:auto;display:block;border-radius:4px;border:1px solid #46382a}
figcaption{font:.75rem "Segoe UI",system-ui,sans-serif;color:#b8a88c;margin-top:.35rem}
.failed p{border:1px dashed #b23a2a;border-radius:4px;padding:1rem;color:#ffc9bd;font:.8rem "Segoe UI",sans-serif;overflow-wrap:anywhere}
details{margin-top:.8rem;color:#b8a88c;font-size:.85rem}
summary{cursor:pointer;font:.75rem "Segoe UI",system-ui,sans-serif}
</style></head><body><main>
<h1>Picture trial</h1>
<p class="lede">Made with Cloudflare's free image models on ${new Date().toISOString().slice(0, 10)}. Click a picture for full size. Where there are two, the left is the newer model (flux-2-klein-4b) and the right the older, cheaper one (flux-1-schnell).</p>
${cards}
</main></body></html>`,
);
console.log(`\nGallery: ${path.join(OUT, "gallery.html")}`);
