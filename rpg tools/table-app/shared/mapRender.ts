// Draws a map as an SVG picture, exactly as the data says: no room, wall or door is ever
// invented or moved. Pure: data in, text out. Expects data that went through sanitizeMap.
import { edgeOf, wallEdges, type FeatureKind, type MapArea, type MapData, type MapToken, type Terrain, type TokenKind } from "./map.ts";

const C = 48; // one square, in pixels
const PAD = 36;
const TITLE_H = 54;
const LEGEND_ROW = 26;
const LEGEND_COL = 224;
const MIN_WIDTH = 520;

const INK = "#2a1f14";

export function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** One 48x48 tile per kind of ground. Each tile carries the faint grid line of its square. */
const GROUND: Record<Terrain, string> = {
  stone: `<rect width="48" height="48" fill="#cdc6b6"/><path d="M0 16h48M0 32h48M16 0v16M36 16v16M22 32v16" stroke="#b3ab99" stroke-width="1" fill="none"/>`,
  wood: `<rect width="48" height="48" fill="#b98d5a"/><path d="M0 12h48M0 24h48M0 36h48M14 0v12M34 12v12M20 24v12M40 36v12" stroke="#99713f" stroke-width="1" fill="none"/>`,
  cave: `<rect width="48" height="48" fill="#a59c8a"/><path d="M6 10q5 -5 10 0M28 20q6 -6 12 0M10 36q6 -5 12 0M32 40q4 -4 8 0" stroke="#8a8170" stroke-width="1.2" fill="none"/>`,
  grass: `<rect width="48" height="48" fill="#9db36a"/><path d="M8 14l2 -6l2 6M30 10l2 -6l2 6M18 34l2 -6l2 6M38 38l2 -6l2 6" stroke="#7d9550" stroke-width="1.2" fill="none"/>`,
  sand: `<rect width="48" height="48" fill="#e3cf95"/><g fill="#c9b377"><circle cx="9" cy="12" r="1"/><circle cx="30" cy="8" r="1"/><circle cx="20" cy="28" r="1"/><circle cx="40" cy="34" r="1"/><circle cx="12" cy="40" r="1"/></g>`,
  water: `<rect width="48" height="48" fill="#7fb0c4"/><path d="M4 14q5 -4 10 0t10 0M24 34q5 -4 10 0t10 0" stroke="#5f93a8" stroke-width="1.4" fill="none"/>`,
  dirt: `<rect width="48" height="48" fill="#b89a72"/><g fill="#9c7f58"><circle cx="10" cy="10" r="1.4"/><circle cx="34" cy="18" r="1.2"/><circle cx="18" cy="36" r="1.4"/><circle cx="40" cy="40" r="1"/></g>`,
  street: `<rect width="48" height="48" fill="#b9b3a6"/><g fill="none" stroke="#9d9789" stroke-width="1"><rect x="3" y="3" width="18" height="12" rx="3"/><rect x="25" y="3" width="20" height="12" rx="3"/><rect x="3" y="19" width="24" height="12" rx="3"/><rect x="31" y="19" width="14" height="12" rx="3"/><rect x="3" y="35" width="14" height="10" rx="3"/><rect x="21" y="35" width="24" height="10" rx="3"/></g>`,
};

const TOKEN_FILL: Record<TokenKind, string> = { hero: "#2b6f8e", ally: "#4c8748", foe: "#a5301f", neutral: "#6a6156" };

/** Small drawings for things in a room, centred on (0,0) within one square. */
const FEATURE: Record<FeatureKind, string> = {
  stairs: `<rect x="-17" y="-17" width="34" height="34" fill="#d9d2c2" stroke="${INK}" stroke-width="1.5"/><path d="M-17 -9h34M-17 -1h34M-17 7h34" stroke="${INK}" stroke-width="1.5"/>`,
  table: `<rect x="-17" y="-11" width="34" height="22" rx="3" fill="#8a5a2b" stroke="${INK}" stroke-width="1.5"/>`,
  chest: `<rect x="-13" y="-9" width="26" height="18" rx="3" fill="#a06a2c" stroke="${INK}" stroke-width="1.5"/><path d="M-13 -2h26" stroke="${INK}" stroke-width="1.5"/><rect x="-2.5" y="-4" width="5" height="6" fill="#e2c14a" stroke="${INK}" stroke-width="1"/>`,
  pillar: `<circle r="12" fill="#b9b1a0" stroke="${INK}" stroke-width="2"/><circle r="6" fill="none" stroke="${INK}" stroke-width="1"/>`,
  barrel: `<circle r="12" fill="#9a6a34" stroke="${INK}" stroke-width="1.5"/><circle r="7" fill="none" stroke="${INK}" stroke-width="1"/>`,
  bed: `<rect x="-11" y="-17" width="22" height="34" rx="3" fill="#c9b9a0" stroke="${INK}" stroke-width="1.5"/><rect x="-8" y="-14" width="16" height="9" rx="2" fill="#efe6d2" stroke="${INK}" stroke-width="1"/>`,
  fire: `<circle r="13" fill="#5a4a3a" stroke="${INK}" stroke-width="1.5"/><path d="M0 -10q8 8 4 14a6 6 0 0 1 -8 0q-4 -6 4 -14z" fill="#e8872a" stroke="#b8501a" stroke-width="1"/>`,
  statue: `<rect x="-11" y="-11" width="22" height="22" fill="#b9b1a0" stroke="${INK}" stroke-width="1.5"/><circle r="6" fill="#8f8777" stroke="${INK}" stroke-width="1"/>`,
  altar: `<rect x="-16" y="-9" width="32" height="18" fill="#d9d2c2" stroke="${INK}" stroke-width="2"/><path d="M0 -6v12M-5 -1h10" stroke="#8c2f22" stroke-width="2"/>`,
  well: `<circle r="13" fill="#b9b1a0" stroke="${INK}" stroke-width="2"/><circle r="8" fill="#4d7f95" stroke="${INK}" stroke-width="1"/>`,
  tree: `<circle r="16" fill="#5f8a3c" stroke="#3f6426" stroke-width="1.5"/><circle cx="-4" cy="-4" r="7" fill="#74a04b"/><circle r="2.5" fill="#5a3d1e"/>`,
  rock: `<path d="M-13 6l4 -14l12 -4l10 9l-3 11l-14 3z" fill="#9a9488" stroke="${INK}" stroke-width="1.5"/>`,
  throne: `<rect x="-10" y="-6" width="20" height="16" fill="#8a5a2b" stroke="${INK}" stroke-width="1.5"/><rect x="-12" y="-14" width="24" height="9" rx="2" fill="#a5301f" stroke="${INK}" stroke-width="1.5"/>`,
  other: `<path d="M0 -11l11 11l-11 11l-11 -11z" fill="#e2c14a" stroke="${INK}" stroke-width="1.5"/>`,
};

/** Short marks for the tokens, all different: "B", or "Be"/"Ba", or "B1"/"B2". */
function tokenMarks(tokens: MapToken[]): string[] {
  const clean = tokens.map((t) => t.name.replace(/[^\p{L}\p{N}]/gu, "") || "?");
  const initial = clean.map((n) => n.slice(0, 1).toUpperCase());
  const marks: (string | null)[] = tokens.map(() => null);
  const used = new Set<string>();
  const take = (i: number, mark: string) => {
    if (used.has(mark)) return false;
    marks[i] = mark;
    used.add(mark);
    return true;
  };
  // 1. A name that carries its own number keeps it: "Guard 3" is G3 whoever else is on the map.
  clean.forEach((n, i) => {
    const number = /(\d{1,2})$/.exec(n)?.[1];
    if (number && n.length > number.length) take(i, initial[i] + number);
    else if (number) take(i, n.slice(0, 3).toUpperCase());
  });
  // 2. The only one with its letter gets the letter alone.
  clean.forEach((_, i) => {
    if (marks[i] === null && initial.filter((c) => c === initial[i]).length === 1) take(i, initial[i]);
  });
  // 3. Otherwise two letters ("Be", "Ba"), and when even those clash, the letter and a free number.
  clean.forEach((n, i) => {
    if (marks[i] !== null) return;
    const two = initial[i] + n.slice(1, 2).toLowerCase();
    const twins = clean.filter((other, j) => marks[j] === null && initial[j] + other.slice(1, 2).toLowerCase() === two).length;
    if (n.length > 1 && twins === 1 && take(i, two)) return;
    for (let k = 1; ; k++) if (take(i, `${initial[i]}${k}`)) return;
  });
  return marks as string[];
}

export function renderMapSvg(map: MapData): string {
  const gridW = map.width * C;
  const gridH = map.height * C;
  // A small map still needs room for its title and the list of who is who.
  const W = Math.max(gridW + PAD * 2, MIN_WIDTH);
  const ox = Math.round((W - gridW) / 2);
  const oy = PAD + TITLE_H;
  const marks = tokenMarks(map.tokens);
  const legendCols = Math.max(1, Math.floor((W - PAD * 2) / LEGEND_COL));
  const legendRows = Math.ceil(map.tokens.length / legendCols);
  const titleSize = Math.max(13, Math.min(26, Math.floor((W - 48) / Math.max(1, map.title.length * 0.6))));
  const H = oy + gridH + PAD + (legendRows ? legendRows * LEGEND_ROW + 8 : 0);
  const out: string[] = [];

  // Which area owns each square. Later areas lie on top of earlier ones (a hut on a meadow).
  const owner: (MapArea | null)[][] = Array.from({ length: map.height }, () => Array<MapArea | null>(map.width).fill(null));
  for (const a of map.areas) {
    for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++) owner[y][x] = a;
  }
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < map.width && y < map.height ? owner[y][x] : null);

  const used = [...new Set(map.areas.map((a) => a.terrain))];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Georgia, 'Palatino Linotype', serif">`,
    `<defs>`,
    ...used.map((t) => `<pattern id="ground-${t}" width="${C}" height="${C}" patternUnits="userSpaceOnUse" x="${ox}" y="${oy}">${GROUND[t]}<path d="M0 0h${C}v${C}" fill="none" stroke="${INK}" stroke-opacity="0.13" stroke-width="1"/></pattern>`),
    // A slight wobble, so walls look drawn by hand rather than ruled.
    `<filter id="hand" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3"/></filter>`,
    `</defs>`,
    `<rect width="${W}" height="${H}" fill="#eadfc4"/>`,
    `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" fill="none" stroke="${INK}" stroke-opacity="0.35" stroke-width="2"/>`,
    `<text x="${W / 2}" y="${PAD + 26}" text-anchor="middle" font-size="${titleSize}" font-variant="small-caps" letter-spacing="${titleSize > 20 ? 1.5 : 0.5}" fill="#5c1a12">${escapeXml(map.title)}</text>`,
  );

  // Ground, square by square, so overlapping areas show the one on top.
  out.push(`<g class="ground">`);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const a = owner[y][x];
      if (a) out.push(`<rect x="${ox + x * C}" y="${oy + y * C}" width="${C}" height="${C}" fill="url(#ground-${a.terrain})"/>`);
    }
  }
  out.push(`</g>`);

  // Walls: on every side of a walled square that faces nothing or another room, unless a door is there.
  // The same rule that decides where a door may go (wallEdges) decides where walls are drawn.
  const doorEdges = new Set(map.doors.map(edgeOf));
  const walls = [...wallEdges(map)].filter((edge) => !doorEdges.has(edge));
  const edgeLine = (edge: string): [number, number, number, number] => {
    const [dir, xs, ys] = edge.split(",");
    const x = ox + Number(xs) * C;
    const y = oy + Number(ys) * C;
    return dir === "h" ? [x, y, x + C, y] : [x, y, x, y + C];
  };
  out.push(`<g class="walls" filter="url(#hand)" stroke="${INK}" stroke-width="5" stroke-linecap="round">`);
  for (const edge of walls) {
    const [x1, y1, x2, y2] = edgeLine(edge);
    out.push(`<line class="wall" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
  }
  out.push(`</g>`);

  // Doors sit in the gap their wall piece left.
  out.push(`<g class="openings">`);
  const drawn = new Set<string>();
  for (const door of map.doors) {
    const edge = edgeOf(door);
    if (drawn.has(edge)) continue;
    drawn.add(edge);
    const [x1, y1, x2, y2] = edgeLine(edge);
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const horizontal = y1 === y2;
    if (door.kind === "open") {
      out.push(`<line class="door door-open" x1="${x1 + (horizontal ? 8 : 0)}" y1="${y1 + (horizontal ? 0 : 8)}" x2="${x2 - (horizontal ? 8 : 0)}" y2="${y2 - (horizontal ? 0 : 8)}" stroke="${INK}" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="3 5"/>`);
      continue;
    }
    const long = 30;
    const thick = 9;
    const w = horizontal ? long : thick;
    const h = horizontal ? thick : long;
    const fill = door.kind === "secret" ? "#cdc6b6" : "#8a5a2b";
    const dash = door.kind === "secret" ? ` stroke-dasharray="4 3"` : "";
    out.push(`<rect class="door door-${door.kind}" x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="2" fill="${fill}" stroke="${INK}" stroke-width="2"${dash}/>`);
    if (door.kind === "locked") out.push(`<circle class="lock" cx="${cx}" cy="${cy}" r="3" fill="#e2c14a" stroke="${INK}" stroke-width="1"/>`);
    // The short stubs of wall on either side of the door leaf.
    const stub = (C - long) / 2;
    out.push(
      horizontal
        ? `<path d="M${x1} ${y1}h${stub}M${x2} ${y2}h${-stub}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
        : `<path d="M${x1} ${y1}v${stub}M${x2} ${y2}v${-stub}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
    );
  }
  out.push(`</g>`);

  // Room names, once per room, at the top of its first rectangle.
  const named = new Set<string>();
  out.push(`<g class="names" font-size="14" font-style="italic" fill="${INK}" text-anchor="middle" paint-order="stroke" stroke="#eadfc4" stroke-opacity="0.75" stroke-width="3">`);
  const taken = new Set([...map.features, ...map.tokens].map((t) => `${t.x},${t.y}`));
  for (const a of map.areas) {
    if (!a.name || named.has(a.id)) continue;
    named.add(a.id);
    // Find the first row with enough free squares in a run for the name, so it is not hidden
    // behind a stair or a marker; with no such row, the top of the room has to do.
    const need = Math.min(a.w, Math.max(1, Math.ceil((a.name.length * 7.5) / C)));
    let cx = a.x + a.w / 2;
    let row = a.y;
    search: for (let y = a.y; y < a.y + a.h; y++) {
      let run = 0;
      for (let x = a.x; x < a.x + a.w; x++) {
        run = taken.has(`${x},${y}`) || owner[y][x] !== a ? 0 : run + 1;
        if (run >= need) {
          cx = x + 1 - need / 2;
          row = y;
          break search;
        }
      }
    }
    out.push(`<text x="${ox + cx * C}" y="${oy + row * C + 18}">${escapeXml(a.name)}</text>`);
  }
  out.push(`</g>`);

  out.push(`<g class="features" font-size="11" fill="${INK}" text-anchor="middle">`);
  for (const f of map.features) {
    const cx = ox + (f.x + 0.5) * C;
    const cy = oy + (f.y + 0.5) * C;
    out.push(`<g class="feature feature-${f.kind}" transform="translate(${cx},${cy})">${FEATURE[f.kind]}</g>`);
    if (f.label) out.push(`<text x="${cx}" y="${cy + 22}" paint-order="stroke" stroke="#eadfc4" stroke-opacity="0.85" stroke-width="3">${escapeXml(f.label)}</text>`);
  }
  out.push(`</g>`);

  // Tokens: one round marker each; several on one square are spread around its centre.
  const sharing = new Map<string, number[]>();
  map.tokens.forEach((t, i) => sharing.set(`${t.x},${t.y}`, [...(sharing.get(`${t.x},${t.y}`) ?? []), i]));
  out.push(`<g class="tokens" font-family="'Segoe UI', Arial, sans-serif" font-weight="700" text-anchor="middle">`);
  map.tokens.forEach((t, i) => {
    const group = sharing.get(`${t.x},${t.y}`)!;
    const crowded = group.length > 1;
    const angle = (group.indexOf(i) / group.length) * Math.PI * 2 - Math.PI / 2;
    const packed = group.length > 4;
    const spread = packed ? 15 : crowded ? 11 : 0;
    const cx = ox + (t.x + 0.5) * C + Math.cos(angle) * spread;
    const cy = oy + (t.y + 0.5) * C + Math.sin(angle) * spread;
    const r = packed ? 8 : crowded ? 12 : 17;
    out.push(
      `<g class="token token-${t.kind}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">` +
        `<circle r="${r}" fill="${TOKEN_FILL[t.kind]}" stroke="#fff8e6" stroke-width="2.5"/>` +
        `<circle r="${r + 1.5}" fill="none" stroke="${INK}" stroke-width="1.5"/>` +
        `<text class="token-mark" y="${packed ? 3 : crowded ? 4 : 5}" font-size="${packed ? 8 : crowded ? 11 : 14}" fill="#fff">${escapeXml(marks[i])}</text>` +
        `</g>`,
    );
  });
  out.push(`</g>`);

  // Who is who.
  if (map.tokens.length) {
    const top = oy + gridH + PAD - 8;
    out.push(`<g class="legend" font-family="'Segoe UI', Arial, sans-serif" font-size="13" fill="${INK}">`);
    map.tokens.forEach((t, i) => {
      const x = PAD + (i % legendCols) * LEGEND_COL;
      const y = top + Math.floor(i / legendCols) * LEGEND_ROW + 14;
      out.push(
        `<circle cx="${x + 9}" cy="${y - 4}" r="9" fill="${TOKEN_FILL[t.kind]}" stroke="${INK}" stroke-width="1"/>` +
          `<text x="${x + 9}" y="${y}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">${escapeXml(marks[i])}</text>` +
          `<text x="${x + 25}" y="${y}">${escapeXml(t.name)}</text>`,
      );
    });
    out.push(`</g>`);
  }

  out.push(`</svg>`);
  return out.join("");
}
