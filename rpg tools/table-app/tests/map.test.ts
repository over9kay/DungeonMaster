import { expect, test } from "vitest";
import { FEATURE_KINDS, FIGURES, applyMapUpdate, sanitizeMap, type MapData } from "../shared/map.ts";
import { renderMapSvg } from "../shared/mapRender.ts";

const count = (svg: string, needle: string) => svg.split(needle).length - 1;
const room = (over: Record<string, unknown> = {}) => ({ id: "cell", name: "The cell", terrain: "stone", x: 1, y: 1, w: 2, h: 2, ...over });
const base = (over: Record<string, unknown> = {}) => ({ title: "The Kennels", width: 8, height: 6, areas: [room()], ...over });
const clean = (raw: unknown) => sanitizeMap(raw).map;

// ---------- cleaning up what the GM sends ----------

test("a sensible map passes through unchanged in meaning", () => {
  const { map, warnings } = sanitizeMap(
    base({
      doors: [{ x: 2, y: 1, side: "e", kind: "locked" }],
      features: [{ x: 1, y: 1, kind: "chest", label: "Gear" }],
      tokens: [{ id: "bear", name: "Bear", kind: "hero", x: 1, y: 2 }],
    }),
  );
  expect(warnings).toEqual([]);
  expect(map).toMatchObject({ title: "The Kennels", width: 8, height: 6 });
  expect(map.areas[0]).toMatchObject({ id: "cell", name: "The cell", terrain: "stone", walls: true, x: 1, y: 1, w: 2, h: 2 });
  expect(map.doors).toEqual([{ x: 2, y: 1, side: "e", kind: "locked" }]);
  expect(map.features).toEqual([{ x: 1, y: 1, kind: "chest", label: "Gear" }]);
  expect(map.tokens).toEqual([{ id: "bear", name: "Bear", kind: "hero", figure: "person", x: 1, y: 2 }]);
});

test("the size is kept within what fits on a screen", () => {
  expect(clean(base({ width: 500, height: -3 }))).toMatchObject({ width: 40, height: 3 });
  expect(clean(base({ width: "wide", height: null }))).toMatchObject({ width: 12, height: 8 });
  expect(clean(base({ width: 7.6, height: 5.2 }))).toMatchObject({ width: 8, height: 5 });
});

test("areas are clipped to the map and dropped when wholly outside, with a warning", () => {
  const { map, warnings } = sanitizeMap(base({ areas: [room({ x: 6, y: 4, w: 9, h: 9 }), room({ id: "lost", x: 50, y: 50 })] }));
  expect(map.areas).toHaveLength(1);
  expect(map.areas[0]).toMatchObject({ x: 6, y: 4, w: 2, h: 2 });
  expect(warnings.join(" ")).toMatch(/1 area/);
});

test("things outside the map or of unknown kind are handled, never crash", () => {
  const { map, warnings } = sanitizeMap(
    base({
      doors: [{ x: 99, y: 1, side: "e" }, { x: 1, y: 1, side: "up" }, { x: 1, y: 1, side: "n", kind: "portcullis" }],
      features: [{ x: -1, y: 0, kind: "chest" }, { x: 1, y: 1, kind: "spaceship", label: "Odd thing" }],
      tokens: [{ id: "x", name: "X", kind: "hero", x: 99, y: 99 }, { name: "Nameless foe", x: 2, y: 2 }],
    }),
  );
  expect(map.doors).toEqual([{ x: 1, y: 1, side: "n", kind: "door" }]);
  expect(map.features).toEqual([{ x: 1, y: 1, kind: "other", label: "Odd thing" }]);
  expect(map.tokens).toEqual([{ id: "nameless-foe", name: "Nameless foe", kind: "neutral", figure: "person", x: 2, y: 2 }]);
  expect(warnings.length).toBeGreaterThan(0);
});

test("outdoor ground has no walls unless asked for, built ground has them unless asked not to", () => {
  const map = clean(
    base({
      areas: [
        room({ id: "a", terrain: "grass" }),
        room({ id: "b", terrain: "water" }),
        room({ id: "c", terrain: "wood" }),
        room({ id: "d", terrain: "grass", walls: true }),
        room({ id: "e", terrain: "stone", walls: false }),
        room({ id: "f", terrain: "lava" }),
      ],
    }),
  );
  expect(map.areas.map((a) => a.walls)).toEqual([false, false, true, true, false, true]);
  expect(map.areas[5].terrain).toBe("stone");
});

test("text is trimmed and shortened, ids are made safe, and junk input gives an empty map", () => {
  const map = clean(base({ title: "  " + "T".repeat(200), areas: [room({ id: "My Room!!", name: "N".repeat(200) })] }));
  expect(map.title.length).toBeLessThanOrEqual(60);
  expect(map.areas[0].id).toBe("my-room");
  expect(map.areas[0].name!.length).toBeLessThanOrEqual(40);
  for (const junk of [null, 42, "map", [], { areas: "none" }]) {
    expect(clean(junk)).toMatchObject({ title: "Map", width: 12, height: 8, areas: [], doors: [], features: [], tokens: [] });
  }
});

test("there are limits on how much one map can hold", () => {
  const many = (n: number, make: (i: number) => unknown) => Array.from({ length: n }, (_, i) => make(i));
  const { map, warnings } = sanitizeMap(
    base({
      width: 40,
      height: 40,
      areas: many(100, (i) => room({ id: `a${i}`, x: i % 38, y: 0, w: 1, h: 1 })),
      features: many(300, (i) => ({ x: i % 40, y: 1, kind: "rock" })),
      tokens: many(100, (i) => ({ id: `t${i}`, name: `T${i}`, x: i % 40, y: 2 })),
    }),
  );
  expect(map.areas.length).toBe(60);
  expect(map.features.length).toBe(120);
  expect(map.tokens.length).toBe(40);
  expect(warnings.length).toBe(3);
});

test("two tokens with the same id become distinct", () => {
  const map = clean(base({ tokens: [{ id: "guard", name: "Guard", x: 1, y: 1 }, { id: "guard", name: "Guard", x: 2, y: 1 }] }));
  expect(map.tokens.map((t) => t.id)).toEqual(["guard", "guard-2"]);
});

// ---------- changing a map during play ----------

const start: MapData = clean(
  base({
    tokens: [
      { id: "bear", name: "Bear", kind: "hero", x: 1, y: 1 },
      { id: "guard", name: "Guard", kind: "foe", x: 2, y: 2 },
    ],
  }),
);

test("tokens move, appear and leave; everything else stays", () => {
  const { map, warnings } = applyMapUpdate(start, {
    tokens: [{ id: "bear", x: 2, y: 1 }, { id: "wolf", name: "Wolf", kind: "hero", x: 1, y: 2 }],
    remove_tokens: ["guard", "ghost"],
  });
  expect(map.tokens).toEqual([
    { id: "bear", name: "Bear", kind: "hero", figure: "person", x: 2, y: 1 },
    { id: "wolf", name: "Wolf", kind: "hero", figure: "person", x: 1, y: 2 },
  ]);
  expect(map.areas).toEqual(start.areas);
  expect(warnings.join(" ")).toMatch(/ghost/);
  expect(start.tokens[0].x).toBe(1);
});

test("a token is found by its name as well as its id, in any case", () => {
  const { map } = applyMapUpdate(start, { tokens: [{ id: "BEAR", x: 2, y: 2 }, { name: "guard", x: 1, y: 2 }], remove_tokens: [] });
  expect(map.tokens.map((t) => [t.id, t.x, t.y])).toEqual([["bear", 2, 2], ["guard", 1, 2]]);
});

test("a move off the map is refused and the token stays where it was", () => {
  const { map, warnings } = applyMapUpdate(start, { tokens: [{ id: "bear", x: 99, y: 1 }] });
  expect(map.tokens[0]).toMatchObject({ x: 1, y: 1 });
  expect(warnings.length).toBe(1);
});

test("the map grows: new areas, doors and features are added, and the title and size can change", () => {
  const { map } = applyMapUpdate(start, {
    title: "The Kennels and beyond",
    width: 12,
    add_areas: [{ id: "hall", name: "Guardroom", terrain: "stone", x: 4, y: 1, w: 3, h: 3 }],
    add_doors: [{ x: 2, y: 1, side: "e" }],
    add_features: [{ x: 5, y: 2, kind: "table" }],
  });
  expect(map.title).toBe("The Kennels and beyond");
  expect(map.width).toBe(12);
  expect(map.areas.map((a) => a.id)).toEqual(["cell", "hall"]);
  expect(map.doors).toHaveLength(1);
  expect(map.features).toHaveLength(1);
});

test("an update with nothing usable in it changes nothing", () => {
  for (const junk of [null, 5, {}, { tokens: "all" }]) expect(applyMapUpdate(start, junk).map).toEqual(start);
});

// ---------- drawing ----------

test("a closed 2 by 2 room has eight wall pieces and its name", () => {
  const svg = renderMapSvg(clean(base()));
  expect(svg.startsWith("<svg")).toBe(true);
  expect(count(svg, 'class="wall"')).toBe(8);
  expect(svg).toContain("The cell");
  expect(svg).toContain("The Kennels");
});

test("a door takes the place of one wall piece", () => {
  const svg = renderMapSvg(clean(base({ doors: [{ x: 2, y: 1, side: "e" }] })));
  expect(count(svg, 'class="wall"')).toBe(7);
  expect(count(svg, 'class="door')).toBe(1);
});

test("a door given from the other side of the same wall is the same door", () => {
  const twoRooms = base({ areas: [room(), room({ id: "next", x: 3, y: 1, w: 2, h: 2 })] });
  const fromLeft = renderMapSvg(clean({ ...twoRooms, doors: [{ x: 2, y: 1, side: "e" }] }));
  const fromRight = renderMapSvg(clean({ ...twoRooms, doors: [{ x: 3, y: 1, side: "w" }] }));
  expect(count(fromLeft, 'class="wall"')).toBe(count(fromRight, 'class="wall"'));
  // Two 2x2 rooms side by side: 8 + 8 outer pieces minus the 2 shared ones counted once = 14, minus the door.
  expect(count(fromLeft, 'class="wall"')).toBe(13);
});

test("two rectangles with the same id are one room, with no wall between them", () => {
  const svg = renderMapSvg(clean(base({ areas: [room(), room({ x: 3, y: 1, w: 2, h: 1 })] })));
  // An L of a 2x2 and a 2x1 block: six squares with six shared sides, so 6*4 - 6*2 = 12 outer pieces.
  expect(count(svg, 'class="wall"')).toBe(12);
});

test("open ground has no walls, but a building standing on it keeps its own", () => {
  const svg = renderMapSvg(clean(base({ areas: [room({ id: "yard", terrain: "grass", x: 0, y: 0, w: 8, h: 6 }), room({ id: "hut", terrain: "wood", x: 3, y: 2, w: 2, h: 2 })] })));
  expect(count(svg, 'class="wall"')).toBe(8);
});

test("every terrain has its own ground", () => {
  for (const terrain of ["stone", "wood", "cave", "grass", "sand", "water", "dirt", "street"]) {
    expect(renderMapSvg(clean(base({ areas: [room({ terrain })] })))).toContain(`url(#ground-${terrain})`);
  }
});

test("tokens show a mark and are listed by name, heroes and foes in different colours", () => {
  const svg = renderMapSvg(start);
  expect(count(svg, 'class="token token-hero"')).toBe(1);
  expect(count(svg, 'class="token token-foe"')).toBe(1);
  expect(svg).toContain(">B<");
  expect(svg).toContain(">G<");
  expect(svg).toContain("Bear");
  expect(svg).toContain("Guard");
});

test("tokens whose names start alike get different marks", () => {
  const svg = renderMapSvg(clean(base({ tokens: [{ name: "Bear", x: 1, y: 1 }, { name: "Bandit", x: 2, y: 1 }, { name: "Bandit", x: 2, y: 2 }] })));
  const marks = [...svg.matchAll(/class="token-mark"[^>]*>([^<]+)</g)].map((m) => m[1]);
  expect(marks).toHaveLength(3);
  expect(new Set(marks).size).toBe(3);
});

test("two tokens on one square are both visible", () => {
  const svg = renderMapSvg(clean(base({ tokens: [{ name: "Bear", x: 1, y: 1 }, { name: "Wolf", x: 1, y: 1 }] })));
  const centres = [...svg.matchAll(/class="token token-[a-z]+" transform="translate\(([\d.]+),([\d.]+)\)"/g)].map((m) => `${m[1]},${m[2]}`);
  expect(centres).toHaveLength(2);
  expect(new Set(centres).size).toBe(2);
});

test("features are drawn and labelled", () => {
  const svg = renderMapSvg(clean(base({ features: [{ x: 1, y: 1, kind: "stairs", label: "Up" }, { x: 2, y: 2, kind: "chest" }] })));
  expect(count(svg, 'class="feature feature-stairs"')).toBe(1);
  expect(count(svg, 'class="feature feature-chest"')).toBe(1);
  expect(svg).toContain(">Up<");
});

// ---------- found in review ----------

const hall = { id: "hall", terrain: "stone", x: 1, y: 1, w: 5, h: 5 };
const walls = (raw: unknown) => count(renderMapSvg(clean(raw)), 'class="wall"');
const wallAt = (svg: string, x1: number, y1: number, x2: number, y2: number) => svg.includes(`class="wall" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`);

test("open ground lying inside a room neither gets walls nor breaks the room's walls", () => {
  const big = { title: "Hall", width: 8, height: 8 };
  expect(walls({ ...big, areas: [hall] })).toBe(20);
  // A pool in the middle, a pool at the edge, a stream right across.
  expect(walls({ ...big, areas: [hall, { id: "pool", terrain: "water", x: 3, y: 3, w: 1, h: 1 }] })).toBe(20);
  expect(walls({ ...big, areas: [hall, { id: "pool", terrain: "water", x: 1, y: 3, w: 1, h: 1 }] })).toBe(20);
  expect(walls({ ...big, areas: [hall, { id: "stream", terrain: "water", x: 3, y: 1, w: 1, h: 5 }] })).toBe(20);
  // The water is still drawn as water.
  expect(renderMapSvg(clean({ ...big, areas: [hall, { id: "pool", terrain: "water", x: 3, y: 3, w: 1, h: 1 }] }))).toContain("url(#ground-water)");
});

test("walls are where the room's sides are, not merely the right number of them", () => {
  // Room at squares (1,1)-(2,2) on a map whose grid starts at pixel (68, 90), 48 pixels a square.
  const svg = renderMapSvg(clean(base()));
  expect(wallAt(svg, 116, 138, 164, 138)).toBe(true); // top side of square (1,1)
  expect(wallAt(svg, 116, 138, 116, 186)).toBe(true); // left side of square (1,1)
  expect(wallAt(svg, 212, 186, 212, 234)).toBe(true); // right side of square (2,2)
  expect(wallAt(svg, 164, 234, 212, 234)).toBe(true); // bottom side of square (2,2)
  expect(wallAt(svg, 164, 138, 164, 186)).toBe(false); // nothing between (1,1) and (2,1)
});

test("a door on each side replaces exactly that side's wall piece", () => {
  for (const [side, gone] of [["n", [116, 138, 164, 138]], ["w", [116, 138, 116, 186]], ["s", [116, 186, 164, 186]], ["e", [164, 138, 164, 186]]] as const) {
    const svg = renderMapSvg(clean(base({ areas: [room({ w: 1, h: 1 })], doors: [{ x: 1, y: 1, side }] })));
    expect(count(svg, 'class="wall"')).toBe(3);
    expect(wallAt(svg, ...(gone as [number, number, number, number]))).toBe(false);
    expect(count(svg, 'class="door')).toBe(1);
  }
});

test("a door that is not on any wall is left out and reported, not drawn floating", () => {
  const { map, warnings } = sanitizeMap(
    base({
      areas: [room(), room({ x: 3, y: 1, w: 1, h: 2 }), room({ id: "yard", terrain: "grass", x: 0, y: 4, w: 8, h: 2 })],
      doors: [
        { x: 1, y: 1, side: "e" }, // in the middle of the room
        { x: 2, y: 1, side: "e" }, // between two rectangles of the same room
        { x: 3, y: 4, side: "e" }, // on open ground
        { x: 6, y: 0, side: "n" }, // on a square with nothing on it
        { x: 1, y: 1, side: "n" }, // a real one
      ],
    }),
  );
  expect(map.doors).toEqual([{ x: 1, y: 1, side: "n", kind: "door" }]);
  expect(warnings.join(" ")).toMatch(/4 doors? .*not on a wall/);
});

test("a door on an existing doorway replaces it, whichever side it is given from", () => {
  const two = clean(base({ areas: [room(), room({ id: "next", x: 3, y: 1, w: 2, h: 2 })], doors: [{ x: 2, y: 1, side: "e", kind: "locked" }] }));
  const fromSame = applyMapUpdate(two, { add_doors: [{ x: 2, y: 1, side: "e", kind: "open" }] }).map;
  expect(fromSame.doors).toEqual([{ x: 2, y: 1, side: "e", kind: "open" }]);
  const fromOther = applyMapUpdate(two, { add_doors: [{ x: 3, y: 1, side: "w", kind: "door" }] }).map;
  expect(fromOther.doors).toHaveLength(1);
  expect(fromOther.doors[0].kind).toBe("door");
  expect(count(renderMapSvg(fromOther), 'class="door door-door"')).toBe(1);
});

const marksOf = (names: string[]) => {
  const svg = renderMapSvg(clean(base({ areas: [room({ x: 0, y: 0, w: 8, h: 6 })], tokens: names.map((name, i) => ({ name, x: i, y: 0 })) })));
  return [...svg.matchAll(/class="token-mark"[^>]*>([^<]+)</g)].map((m) => m[1]);
};

test("a numbered name keeps its own number on the marker", () => {
  expect(marksOf(["Guard 1", "Guard 3"])).toEqual(["G1", "G3"]);
  expect(marksOf(["Guard 2", "Guard 1"])).toEqual(["G2", "G1"]);
  expect(new Set(marksOf(["B1", "Bandit", "Bandit"])).size).toBe(3);
  expect(marksOf(["B1", "Bandit", "Bandit"])[0]).toBe("B1");
  expect(new Set(marksOf(["Guard", "Guard", "Guard 2", "Gorm", "G"])).size).toBe(5);
});

test("tokens are found by id before name, and removing happens before adding", () => {
  const m = clean(base({ tokens: [{ id: "a", name: "Wolf", x: 1, y: 1 }, { id: "wolf", name: "Grey One", x: 2, y: 1 }] }));
  expect(applyMapUpdate(m, { tokens: [{ id: "wolf", x: 2, y: 2 }] }).map.tokens.map((t) => [t.id, t.y])).toEqual([["a", 1], ["wolf", 2]]);
  const swapped = applyMapUpdate(start, { remove_tokens: ["guard"], tokens: [{ id: "guard", name: "Fresh guard", kind: "foe", x: 1, y: 2 }] });
  expect(swapped.map.tokens.find((t) => t.id === "guard")).toMatchObject({ name: "Fresh guard", x: 1, y: 2 });
});

test("moving by a name that several tokens share is refused with their ids", () => {
  const m = clean(base({ tokens: [{ name: "Guard", x: 1, y: 1 }, { name: "Guard", x: 2, y: 1 }] }));
  const { map, warnings } = applyMapUpdate(m, { tokens: [{ name: "Guard", x: 2, y: 2 }] });
  expect(map.tokens.map((t) => [t.x, t.y])).toEqual([[1, 1], [2, 1]]);
  expect(warnings.join(" ")).toMatch(/guard, guard-2/);
});

test("a room cut off at the map's edge and a full token list are both reported", () => {
  expect(sanitizeMap(base({ areas: [room({ name: "Great Hall", x: 6, y: 4, w: 9, h: 9 })] })).warnings.join(" ")).toMatch(/Great Hall.*edge/);
  const full = clean(base({ width: 40, tokens: Array.from({ length: 40 }, (_, i) => ({ id: `t${i}`, name: `T${i}`, x: i, y: 1 })) }));
  expect(applyMapUpdate(full, { tokens: [{ id: "extra", name: "Extra", x: 1, y: 2 }] }).warnings.join(" ")).toMatch(/full|40/);
});

test("room ids that differ only in accents stay different rooms", () => {
  const m = clean(base({ areas: [room({ id: "Raum Ä", x: 1 }), room({ id: "Raum Ö", x: 3 })] }));
  expect(m.areas[0].id).not.toBe(m.areas[1].id);
  expect(count(renderMapSvg(m), 'class="wall"')).toBe(14);
});

test("control characters never reach the drawing", () => {
  const svg = renderMapSvg(clean(base({ title: "Bad\u0000\u0001\u001b title", areas: [room({ name: "A\u0007B" })] })));
  expect(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(svg)).toBe(false);
});

test("a tiny map still has room for its title and legend", () => {
  const svg = renderMapSvg(clean({ title: "The Very Long Name Of A Very Small Cupboard Indeed", width: 3, height: 3, areas: [{ id: "c", x: 0, y: 0, w: 3, h: 3 }], tokens: [{ name: "Bartholomew the Unready", x: 1, y: 1 }] }));
  const width = Number(/viewBox="0 0 (\d+)/.exec(svg)![1]);
  expect(width).toBeGreaterThanOrEqual(520);
});

const nameY = (svg: string, name: string) => Number(new RegExp(`<text x="[\\d.]+" y="([\\d.]+)">${name}<`).exec(svg)![1]);

test("a room's name moves out of the way of things standing in its top row", () => {
  const big = room({ id: "hall", name: "Hall", x: 1, y: 1, w: 3, h: 3 });
  const free = renderMapSvg(clean(base({ areas: [big] })));
  const blocked = renderMapSvg(
    clean(base({ areas: [big], features: [{ x: 2, y: 1, kind: "stairs" }], tokens: [{ name: "Wolf", x: 1, y: 1 }, { name: "Bear", x: 3, y: 1 }] })),
  );
  expect(nameY(blocked, "Hall")).toBeGreaterThan(nameY(free, "Hall"));
  // With every row taken it falls back to the top rather than vanishing.
  const full = renderMapSvg(clean(base({ areas: [room({ id: "nook", name: "Nook", w: 1, h: 1 })], tokens: [{ name: "Bear", x: 1, y: 1 }] })));
  expect(full).toContain(">Nook<");
});

test("text from the GM can never become markup", () => {
  const svg = renderMapSvg(
    clean(base({ title: '<script>alert(1)</script> & "q"', areas: [room({ name: "<img onerror=x>" })], tokens: [{ name: "</svg><script>", x: 1, y: 1 }] })),
  );
  expect(svg).not.toContain("<script");
  expect(svg).not.toContain("<img");
  expect(svg).toContain("&lt;script&gt;");
  expect(count(svg, "</svg>")).toBe(1);
});

test("an empty map still draws", () => {
  const svg = renderMapSvg(clean(null));
  expect(svg).toContain("</svg>");
  expect(count(svg, 'class="wall"')).toBe(0);
});

// ---------- little figures ----------

test("each token carries a figure; an unknown or missing one becomes a plain person", () => {
  const { map } = sanitizeMap(base({ tokens: [
    { name: "Bear", kind: "hero", figure: "Warrior", x: 1, y: 1 },
    { name: "Thing", kind: "foe", figure: "dragon-turtle", x: 2, y: 1 },
    { name: "Wolfhound", kind: "ally", figure: "beast", x: 2, y: 2 },
  ] }));
  expect(map.tokens.map((t) => t.figure)).toEqual(["warrior", "person", "beast"]);
});

test("a token keeps its figure when it moves, and can change it without moving", () => {
  const { map } = sanitizeMap(base({ tokens: [{ id: "stranger", name: "Stranger", kind: "neutral", figure: "rogue", x: 1, y: 1 }] }));
  const moved = applyMapUpdate(map, { tokens: [{ id: "stranger", x: 2, y: 2 }] }).map;
  expect(moved.tokens[0]).toMatchObject({ figure: "rogue", x: 2, y: 2 });
  const revealed = applyMapUpdate(moved, { tokens: [{ id: "stranger", kind: "foe", figure: "sorcerer" }] });
  expect(revealed.map.tokens[0]).toMatchObject({ figure: "sorcerer", kind: "foe", x: 2, y: 2 });
  expect(revealed.warnings).toEqual([]);
});

test("every figure and every kind of object is drawn as its own picture, inside its square", () => {
  const pictures = new Set<string>();
  for (const figure of FIGURES) {
    const svg = renderMapSvg(clean(base({ tokens: [{ name: "X", kind: "foe", figure, x: 1, y: 1 }] })));
    expect(svg).toContain(`data-figure="${figure}"`);
    pictures.add(svg.slice(svg.indexOf('<g class="tokens"'), svg.indexOf('<g class="legend"')));
  }
  expect(pictures.size).toBe(FIGURES.length);
  const drawings = new Set<string>();
  for (const kind of FEATURE_KINDS) {
    const svg = renderMapSvg(clean(base({ features: [{ kind, x: 1, y: 1 }] })));
    expect(count(svg, `class="feature feature-${kind}"`)).toBe(1);
    drawings.add(svg.slice(svg.indexOf('<g class="features"'), svg.indexOf('<g class="tokens"')));
  }
  expect(drawings.size).toBe(FEATURE_KINDS.length);
});

test("a map saved before figures existed still draws", () => {
  const old = { ...start, tokens: start.tokens.map(({ figure, ...rest }) => rest) } as unknown as typeof start;
  expect(renderMapSvg(old)).toContain("</svg>");
});
