import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { CloudflarePainter, PictureError, readKey } from "../server/pictures/cloudflare.ts";
import { DEFAULT_STYLE, readLooks, setHeroLook, type Looks } from "../server/pictures/looks.ts";
import { buildPrompt, composeScene, pictureFileName, sizeFor, styleWithoutLight } from "../server/pictures/prompt.ts";
import { portraitFile } from "../server/pictures/files.ts";

const looks: Looks = {
  style: "STYLE.",
  heroes: {
    Bear: { label: "the bearded giant", looks: "a huge human barbarian with a brown beard", portrait: "pictures/heroes/Bear.jpg" },
    Wolf: { label: "the black-haired swordsman", looks: "a lean human barbarian with long black hair", portrait: null },
  },
};

// ---------- prompt ----------

test("hero names never reach the image model; their looks do", () => {
  const p = buildPrompt(looks, "Bear kicks the door in while Wolf watches. Bear's axe is raised.", []);
  expect(p.prompt).not.toMatch(/\bBear\b/);
  expect(p.prompt).not.toMatch(/\bWolf\b/);
  expect(p.prompt).toContain("the bearded giant kicks the door in while the black-haired swordsman watches.");
  expect(p.prompt).toContain("the bearded giant's axe is raised.");
  expect(p.prompt).toContain("a huge human barbarian with a brown beard");
  expect(p.prompt).toContain("a lean human barbarian with long black hair");
  expect(p.prompt.startsWith("STYLE. ")).toBe(true);
});

test("names are matched as whole words and in any case", () => {
  const p = buildPrompt(looks, "A bear trap, a bearded man and BEAR himself. Wolfsbane grows here.", []);
  expect(p.prompt).toContain("A bear trap, a bearded man and the bearded giant himself.");
  expect(p.prompt).toContain("Wolfsbane grows here.");
  expect(p.references).toEqual(["pictures/heroes/Bear.jpg"]);
});

test("a hero with a portrait is tied to its reference image, one without is only described", () => {
  const p = buildPrompt(looks, "Bear and Wolf dance.", []);
  expect(p.references).toEqual(["pictures/heroes/Bear.jpg"]);
  expect(p.prompt).toContain("the bearded giant is the person in image 1");
  expect(p.prompt).not.toContain("image 2");
});

test("heroes listed by the GM are included even when not named in the description", () => {
  const p = buildPrompt(looks, "Two northmen stand over four guards.", ["Bear", "wolf", "Nobody"]);
  expect(p.references).toEqual(["pictures/heroes/Bear.jpg"]);
  expect(p.prompt).toContain("a lean human barbarian with long black hair");
});

test("a picture without heroes has no references and no hero text", () => {
  const p = buildPrompt(looks, "A drowned vault under the city.", []);
  expect(p.references).toEqual([]);
  expect(p.prompt).toBe("STYLE. A drowned vault under the city.");
});

test("at most four reference pictures are used", () => {
  const many: Looks = { style: "S.", heroes: {} };
  for (const n of ["Ann", "Bob", "Cid", "Dee", "Eve"]) many.heroes[n] = { label: `hero ${n.toLowerCase()}x`, looks: "x", portrait: `p/${n}.jpg` };
  expect(buildPrompt(many, "Ann, Bob, Cid, Dee and Eve.", []).references).toHaveLength(4);
});

test("an overlong description is cut, the heroes' looks are kept", () => {
  const p = buildPrompt(looks, "Bear " + "very ".repeat(1000) + "angry.", []);
  expect(p.prompt.length).toBeLessThanOrEqual(2000);
  expect(p.prompt).toContain("a huge human barbarian with a brown beard");
});

test("a hero whose looks are not stored yet still never has their name sent", () => {
  const p = buildPrompt(looks, "Krongar and Bear fight. Zara watches Krongar.", [], ["Bear", "Wolf", "Krongar", "Zara"]);
  expect(p.prompt).not.toMatch(/Krongar|Zara|\bBear\b/);
  expect(p.prompt).toContain("the first adventurer and the bearded giant fight. the second adventurer watches the first adventurer.");
});

test("possessive and German genitive forms are caught", () => {
  const p = buildPrompt(looks, "Bears Axt, Bear’s Bart und Wolf's Klinge.", []);
  expect(p.prompt).not.toMatch(/Bear|Wolf/);
  expect(p.prompt).toContain("the bearded giant's Axt, the bearded giant's Bart und the black-haired swordsman's Klinge.");
});

test("the longer of two overlapping names wins, and a label is never searched again", () => {
  const two: Looks = {
    style: "S.",
    heroes: {
      Wolf: { label: "the swordsman", looks: "lean", portrait: null },
      "Wolf Fang": { label: "the friend of Wolf", looks: "old", portrait: null },
    },
  };
  const p = buildPrompt(two, "Wolf Fang greets Wolf.", []);
  expect(p.prompt).toContain("the friend of Wolf greets the swordsman.");
});

test("a hero with a long name is also recognised by its first word", () => {
  const p = buildPrompt({ style: "S.", heroes: {} }, "Krongar leaps. Krongar the Mighty roars.", [], ["Krongar the Mighty"]);
  expect(p.prompt).toBe("S. the first adventurer leaps. the first adventurer roars.");
});

test("odd characters in names and labels are taken literally", () => {
  const odd: Looks = { style: "S.", heroes: { "A.B (x)": { label: "the $& one $1", looks: "tall", portrait: null }, "": { label: "nobody", looks: "x", portrait: null } } };
  const p = buildPrompt(odd, "A.B (x) waits. AxB waits.", []);
  expect(p.prompt).toContain("the $& one $1 waits. AxB waits.");
  expect(p.prompt).not.toContain("nobody");
});

test("a crowded scene keeps the scene and every hero's label, within the length limit", () => {
  const crowd: Looks = { style: "S.", heroes: {} };
  const names = ["Ann", "Bob", "Cid", "Dee", "Eve", "Fay"];
  for (const n of names) crowd.heroes[n] = { label: `the ${n.toLowerCase()}-ish one`, looks: `${n.toLowerCase()}look `.repeat(57).trim(), portrait: `pictures/heroes/${n}.jpg` };
  const scene = "They all stand on the wall of the burning city and watch the black galleys come in.";
  const p = buildPrompt(crowd, `${names.join(", ")}. ${scene}`, []);
  expect(p.prompt.length).toBeLessThanOrEqual(2000);
  expect(p.prompt).toContain(scene);
  for (const n of names) expect(p.prompt).toContain(`the ${n.toLowerCase()}-ish one is`);
  expect(p.references).toHaveLength(4);
});

test("the prompt for the local model is short, has the looks up front and no talk of reference images", () => {
  const long: Looks = { style: "Pulp sword-and-sorcery illustration in the style of a 1970s fantasy paperback cover, oil painting, dramatic torchlight, rich shadows, heroic anatomy.", heroes: { Bear: { label: "the bearded giant", looks: "a huge broad-shouldered human barbarian from the cold north, with shaggy brown hair to his shoulders and a thick brown beard, a scar across the bridge of his nose", portrait: "pictures/heroes/Bear.jpg" } } };
  const p = buildPrompt(long, "Bear creeps through a torchlit temple beneath a huge idol while priests chant in the smoke.", []);
  expect(p.localPrompt).not.toMatch(/image \d|keep that face|\bBear\b/);
  expect(p.localPrompt.length).toBeLessThanOrEqual(420);
  expect(p.localPrompt).toContain("the bearded giant creeps through a torchlit temple");
  expect(p.localPrompt).toContain("a huge broad-shouldered human barbarian");
  expect(p.localPrompt).toContain("Pulp sword-and-sorcery illustration");
  // The scene comes before the long description of looks, so it survives the model's short attention.
  expect(p.localPrompt.indexOf("torchlit temple")).toBeLessThan(p.localPrompt.indexOf("broad-shouldered"));
  expect(buildPrompt(long, "A drowned vault.", []).localPrompt).toMatch(/A drowned vault\./);
});

test("picture sizes", () => {
  expect(sizeFor("square")).toEqual({ width: 1024, height: 1024 });
  expect(sizeFor("wide")).toEqual({ width: 1280, height: 768 });
  expect(sizeFor("tall")).toEqual({ width: 768, height: 1280 });
  expect(sizeFor(undefined)).toEqual({ width: 1280, height: 768 });
});

test("picture file names are dated, safe and unique-ish", () => {
  const at = new Date(2026, 10, 26, 21, 5, 9);
  expect(pictureFileName("The Pale Thing: rises!", at)).toBe("pictures/2026-11-26/210509-the-pale-thing-rises.jpg");
  expect(pictureFileName("..\\..\\evil", at)).toBe("pictures/2026-11-26/210509-evil.jpg");
  expect(pictureFileName("???", at)).toBe("pictures/2026-11-26/210509-picture.jpg");
  expect(pictureFileName("x".repeat(200), at).length).toBeLessThan(90);
});

// ---------- looks ----------

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "table-looks-"));
});

test("a campaign without looks gets the default style and no heroes", () => {
  expect(readLooks(dir)).toEqual({ style: DEFAULT_STYLE, heroes: {} });
});

test("setting a hero's look is saved and read back", () => {
  setHeroLook(dir, "Bear", { label: "the bearded giant", looks: "huge, brown beard", portrait: null });
  setHeroLook(dir, "Bear", { label: "the bearded giant", looks: "huge, brown beard", portrait: "pictures/heroes/Bear.jpg" });
  expect(readLooks(dir).heroes.Bear.portrait).toBe("pictures/heroes/Bear.jpg");
  expect(Object.keys(readLooks(dir).heroes)).toEqual(["Bear"]);
});

test("a label that contains the hero's name is replaced, because names turn men into animals", () => {
  setHeroLook(dir, "Wolf", { label: "Wolf the swordsman", looks: "lean", portrait: null });
  expect(readLooks(dir).heroes.Wolf.label).not.toMatch(/wolf/i);
});

test("other heroes' names are taken out of a stored label and looks", () => {
  const stored = setHeroLook(dir, "Wolf", { label: "Bear's lean friend", looks: "a lean human, shorter than Bear, with Wolf-grey eyes", portrait: null }, ["Bear", "Wolf"]);
  expect(stored.label).not.toMatch(/Bear|Wolf/);
  expect(stored.looks).not.toMatch(/Bear|Wolf/);
  expect(stored.looks).toContain("a lean human, shorter than");
});

test("a portrait path that points anywhere but the heroes folder is ignored", () => {
  for (const bad of ["../rpg tools/table-app/cloudflare.env", "C:\\Windows\\win.ini", "pictures/heroes/../../party.md", "pictures/2026-11-26/x.jpg", "pictures/heroes/Bear.png.exe"]) {
    fs.writeFileSync(path.join(dir, "looks.json"), JSON.stringify({ heroes: { Bear: { label: "x", looks: "y", portrait: bad } } }));
    expect(readLooks(dir).heroes.Bear.portrait).toBeNull();
  }
  fs.writeFileSync(path.join(dir, "looks.json"), JSON.stringify({ heroes: { Bear: { label: "x", looks: "y", portrait: "pictures/heroes/Bear.jpg" } } }));
  expect(readLooks(dir).heroes.Bear.portrait).toBe("pictures/heroes/Bear.jpg");
});

test("portrait files are safe and distinct for unusual names", () => {
  expect(portraitFile("Bear")).toBe("pictures/heroes/Bear.jpg");
  expect(portraitFile("Zoë")).not.toBe(portraitFile("Zoe"));
  expect(portraitFile("Ωμέγα")).not.toBe(portraitFile("Альфа"));
  for (const name of ["Zoë", "Ωμέγα", "..\\..\\evil", "CON", "a/b"]) expect(portraitFile(name)).toMatch(/^pictures\/heroes\/[A-Za-z0-9 _-]+\.jpg$/);
  expect(portraitFile("CON")).not.toBe("pictures/heroes/CON.jpg");
});

test("a campaign that names no style has its game's, and a character without a handle is called by the game's word", () => {
  const game = { style: "Soft watercolour, late summer light.", character: "kid" };
  expect(readLooks(dir, game).style).toBe("Soft watercolour, late summer light.");
  expect(setHeroLook(dir, "Mirela", { label: "Mirela", looks: "A tall girl with a red bicycle.", portrait: null }, ["Mirela"], game).label).toBe("kid number 1");
  // The game's style is not copied into the campaign: it keeps following its game.
  expect(JSON.parse(fs.readFileSync(path.join(dir, "looks.json"), "utf8")).style).toBeUndefined();
  expect(readLooks(dir, { style: "Another line.", character: "kid" }).style).toBe("Another line.");
  fs.writeFileSync(path.join(dir, "looks.json"), JSON.stringify({ heroes: { Tobin: { looks: "A small boy in a raincoat." } } }));
  expect(readLooks(dir, game).heroes.Tobin.label).toBe("the kid");
});

test("a campaign's own style wins over its game's and is kept when a look is saved", () => {
  fs.writeFileSync(path.join(dir, "looks.json"), JSON.stringify({ style: "Ink and wash.", heroes: {} }));
  const game = { style: "Soft watercolour.", character: "kid" };
  expect(readLooks(dir, game).style).toBe("Ink and wash.");
  setHeroLook(dir, "Oksa", { label: "the girl with the braid", looks: "A girl with a long braid.", portrait: null }, [], game);
  expect(JSON.parse(fs.readFileSync(path.join(dir, "looks.json"), "utf8")).style).toBe("Ink and wash.");
});

test("a broken looks file falls back to defaults without being overwritten", () => {
  fs.writeFileSync(path.join(dir, "looks.json"), "{oops");
  expect(readLooks(dir)).toEqual({ style: DEFAULT_STYLE, heroes: {} });
  expect(fs.readFileSync(path.join(dir, "looks.json"), "utf8")).toBe("{oops");
});

// ---------- cloudflare ----------

test("readKey reads both values and reports a missing or empty file as null", () => {
  const file = path.join(dir, "cloudflare.env");
  expect(readKey(file)).toBeNull();
  fs.writeFileSync(file, "# comment\nCLOUDFLARE_ACCOUNT_ID=\nCLOUDFLARE_API_TOKEN=\n");
  expect(readKey(file)).toBeNull();
  fs.writeFileSync(file, 'CLOUDFLARE_ACCOUNT_ID = abc123 \r\nCLOUDFLARE_API_TOKEN="cfut_x"\r\n');
  expect(readKey(file)).toEqual({ accountId: "abc123", token: "cfut_x" });
});

function painter(answer: () => Response | Promise<Response>, key: { accountId: string; token: string } | null = { accountId: "acc", token: "tok" }) {
  const calls: { url: string; init: RequestInit }[] = [];
  const p = new CloudflarePainter({
    key: () => key,
    fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return answer();
    }) as unknown as typeof fetch,
  });
  return { p, calls };
}
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

test("paints through the cheap model with prompt, size and reference pictures", async () => {
  const { p, calls } = painter(() => new Response(JSON.stringify({ success: true, result: { image: jpeg.toString("base64") } }), { status: 200 }));
  const out = await p.generate({ prompt: "A vault.", width: 1280, height: 768, references: [Buffer.from("ref")] });
  expect(Buffer.compare(out, jpeg)).toBe(0);
  expect(calls[0].url).toBe("https://api.cloudflare.com/client/v4/accounts/acc/ai/run/@cf/black-forest-labs/flux-2-klein-4b");
  expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  const form = calls[0].init.body as FormData;
  expect(form.get("prompt")).toBe("A vault.");
  expect(form.get("width")).toBe("1280");
  expect(form.get("height")).toBe("768");
  expect((form.get("input_image_0") as Blob).size).toBe(3);
  expect(calls[0].init.signal).toBeInstanceOf(AbortSignal);
});

test("a raw image answer is accepted too", async () => {
  const { p } = painter(() => new Response(jpeg, { status: 200, headers: { "content-type": "image/jpeg" } }));
  expect(Buffer.compare(await p.generate({ prompt: "x", width: 1024, height: 1024, references: [] }), jpeg)).toBe(0);
});

test("without a key it says pictures are not set up, and calls nobody", async () => {
  const { p, calls } = painter(() => new Response("", { status: 200 }), null);
  await expect(p.generate({ prompt: "x", width: 1024, height: 1024, references: [] })).rejects.toThrow("Pictures are not set up on this PC.");
  expect(calls).toHaveLength(0);
  expect(p.available).toBe(false);
});

test("a refusal or error from the service becomes one plain sentence without the key in it", async () => {
  const { p } = painter(() => new Response(JSON.stringify({ success: false, errors: [{ code: 8007, message: "AiError: Input prompt contains NSFW content. tok" }] }), { status: 400 }));
  const err = await p.generate({ prompt: "x", width: 1024, height: 1024, references: [] }).catch((e) => e);
  expect(err).toBeInstanceOf(PictureError);
  expect(err.message).toBe("The picture service refused this picture.");
});

test("a used-up daily allowance is named as such", async () => {
  const { p } = painter(() => new Response(JSON.stringify({ success: false, errors: [{ code: 4006, message: "you have used up your daily free allocation of 10,000 neurons" }] }), { status: 429 }));
  await expect(p.generate({ prompt: "x", width: 1024, height: 1024, references: [] })).rejects.toThrow(
    "Today's free pictures are used up. They come back tomorrow.",
  );
});

test("a wrong key is named as such", async () => {
  const { p } = painter(() => new Response(JSON.stringify({ success: false, errors: [{ code: 10000, message: "Authentication error" }] }), { status: 401 }));
  await expect(p.generate({ prompt: "x", width: 1024, height: 1024, references: [] })).rejects.toThrow(
    "The picture service did not accept the key in cloudflare.env.",
  );
});

test("an answer that is not a picture is an error, not a broken file", async () => {
  const { p } = painter(() => new Response(JSON.stringify({ success: true, result: {} }), { status: 200 }));
  await expect(p.generate({ prompt: "x", width: 1024, height: 1024, references: [] })).rejects.toThrow("The picture service could not paint this picture.");
  const html = painter(() => new Response("<html>gateway</html>", { status: 502 }));
  await expect(html.p.generate({ prompt: "x", width: 1024, height: 1024, references: [] })).rejects.toThrow("The picture service could not paint this picture.");
});

test("a network failure is an error in plain words", async () => {
  const { p } = painter(() => {
    throw new Error("getaddrinfo ENOTFOUND");
  });
  await expect(p.generate({ prompt: "x", width: 1024, height: 1024, references: [] })).rejects.toThrow("The picture service could not be reached.");
});

// ---------- a scene in pieces ----------

test("a scene is put together most important thing first, each piece one short sentence", () => {
  expect(
    composeScene({
      subject: "A giant serpent rears out of a pool over Bear",
      setting: "  A stone temple hall with two pillars.  ",
      others: "",
      view: "Seen from behind the hero",
      light: "Cold moonlight",
      mood: "tense",
    }),
  ).toBe("A giant serpent rears out of a pool over Bear. A stone temple hall with two pillars. Seen from behind the hero. Cold moonlight. tense.");
  expect(composeScene({ subject: "A lone tower" })).toBe("A lone tower.");
  // A piece that runs on is cut short, so it cannot crowd out the others.
  const long = composeScene({ subject: "word ".repeat(200), light: "Noon sun" });
  expect(long.length).toBeLessThan(350);
  expect(long.endsWith("Noon sun.")).toBe(true);
});

test("a scene with its own light is not given the style's torchlight as well", () => {
  expect(styleWithoutLight(DEFAULT_STYLE)).toBe("Pulp sword-and-sorcery illustration in the style of a 1970s fantasy paperback cover, oil painting, rich shadows, heroic anatomy.");
  expect(styleWithoutLight("Ink drawing, candlelight.")).toBe("Ink drawing.");
  const own = buildPrompt({ ...looks, style: DEFAULT_STYLE }, "A ship's deck. Bright noon sun.", [], [], { ownLight: true });
  expect(own.prompt).not.toContain("torchlight");
  expect(buildPrompt({ ...looks, style: DEFAULT_STYLE }, "A cellar.", []).prompt).toContain("dramatic torchlight");
});

test("in a wide scene heroes are painted from their written looks, without their portraits", () => {
  const wide = buildPrompt(looks, "Bear kicks the door in.", [], [], { portraits: false });
  expect(wide.references).toEqual([]);
  expect(wide.prompt).toContain("the bearded giant is a huge human barbarian with a brown beard.");
  expect(wide.prompt).not.toContain("image 1");
  const close = buildPrompt(looks, "Bear kicks the door in.", [], [], { portraits: true });
  expect(close.references).toEqual(["pictures/heroes/Bear.jpg"]);
});

test("a fine picture is painted by the bigger model", async () => {
  const { p, calls } = painter(() => new Response(JSON.stringify({ result: { image: jpeg.toString("base64") } }), { status: 200 }));
  await p.generate({ prompt: "A vault.", width: 1280, height: 768, references: [], quality: "fine" });
  await p.generate({ prompt: "A vault.", width: 1280, height: 768, references: [], quality: "normal" });
  expect(calls[0].url.endsWith("/flux-2-klein-9b")).toBe(true);
  expect(calls[1].url.endsWith("/flux-2-klein-4b")).toBe(true);
});
