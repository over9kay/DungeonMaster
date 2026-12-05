// The little pictures on a map: a figure for everyone who stands on it and a drawing for
// each kind of object. All are drawn around (0,0) and fit inside one 48-pixel square.
import type { FeatureKind, Figure } from "./map.ts";

const INK = "#2a1f14";
const SKIN = "#e6c39a";
const STEEL = "#b4bbc0";
const WOOD = "#8a5a2b";
const GOLD = "#e2c14a";
const BONE = "#efe9d8";
const DARK = "#4a3a2a";
const STONE = "#b9b1a0";

/** Outline attributes. */
const o = (w = 1.4) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
/** A line with an ink outline: an arm, a leg, a staff. */
const limb = (d: string, color: string, w: number) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 2.2}" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const mirror = (svg: string) => `${svg}<g transform="scale(-1,1)">${svg}</g>`;

interface Person {
  robe?: boolean;
  skin?: string;
  /** Drawn behind the body (a cape, wings, a quiver). */
  behind?: string;
  /** Drawn on the head (hair, a helmet, a hat). */
  head?: string;
  /** Drawn last (weapons, a shield). */
  gear?: string;
  /** A circle behind the head in this colour: a hood. */
  hood?: string;
}

function person(cloth: string, p: Person = {}): string {
  const skin = p.skin ?? SKIN;
  const body = p.robe
    ? `<path d="M-7.5 -6Q0 -9 7.5 -6L10 14Q0 16.5 -10 14Z" fill="${cloth}" ${o()}/>`
    : limb("M-3.5 6L-4.5 14M3.5 6L4.5 14", DARK, 3.2) + `<path d="M-7.5 -6Q0 -9 7.5 -6L8.5 8H-8.5Z" fill="${cloth}" ${o()}/><path d="M-8.3 4.5H8.3" stroke="${DARK}" stroke-width="1.6"/>`;
  return (
    (p.behind ?? "") +
    limb("M-7 -4L-10.5 5M7 -4L10.5 5", cloth, 3) +
    body +
    dot(-10.5, 5.6, 1.9, skin) +
    dot(10.5, 5.6, 1.9, skin) +
    (p.hood ? `<circle cy="-12.5" r="7.2" fill="${p.hood}" ${o()}/>` : "") +
    `<circle cy="-12.5" r="${p.hood ? 4.8 : 5.5}" fill="${skin}" ${o()}/>` +
    dot(-2, -12.3, 0.8, INK) +
    dot(2, -12.3, 0.8, INK) +
    (p.head ?? "") +
    (p.gear ?? "")
  );
}

const HAIR = `<path d="M-5.6 -13.6A5.6 5.6 0 0 1 5.6 -13.6Q0 -16.2 -5.6 -13.6Z" fill="#5a3d1e" ${o(1)}/>`;
const HELMET = `<path d="M-5.9 -13A5.9 5.9 0 0 1 5.9 -13V-11.6H-5.9Z" fill="${STEEL}" ${o(1.2)}/><path d="M0 -13.5V-10.2" ${o(1.2)}/>`;
const SWORD = limb("M11 6L15.5 -13", STEEL, 1.8) + `<path d="M8.6 2.4L13.6 4.6" ${o(2)}/>`;
const ROUND_SHIELD = `<circle cx="-11" cy="3" r="6.4" fill="#9a6a34" ${o()}/><circle cx="-11" cy="3" r="2" fill="${STEEL}" ${o(1)}/>`;

/** Darkens a colour a little, for a hood or a cape in the wearer's colour. */
function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const part = (shift: number) => Math.round(((n >> shift) & 255) * 0.68).toString(16).padStart(2, "0");
  return `#${part(16)}${part(8)}${part(0)}`;
}

/** Every figure, drawn in the colour of its side (hero, ally, foe, neutral). */
const FIGURES: Record<Figure, (color: string) => string> = {
  person: (c) => person(c, { head: HAIR }),
  warrior: (c) => person(c, { head: HELMET, gear: SWORD + ROUND_SHIELD }),
  guard: (c) =>
    person(c, {
      head: HELMET,
      gear:
        limb("M12 15V-17", WOOD, 1.6) +
        `<path d="M12 -23L14.6 -17H9.4Z" fill="${STEEL}" ${o(1)}/>` +
        `<rect x="-15.5" y="-3" width="8.5" height="11.5" rx="2" fill="${shade(c)}" ${o()}/><path d="M-11.2 -1V6.5" ${o(1)}/>`,
    }),
  archer: (c) =>
    person(c, {
      hood: shade(c),
      behind: `<rect x="5" y="-12" width="3.6" height="10" rx="1" transform="rotate(22 7 -7)" fill="${WOOD}" ${o(1)}/>`,
      gear: limb("M-12 -9Q-19 3 -12 14", WOOD, 1.6) + `<path d="M-12 -9V14" stroke="${INK}" stroke-width="0.7"/>`,
    }),
  rogue: (c) =>
    person(shade(c), {
      hood: shade(shade(c)),
      behind: `<path d="M-8 -6L-11.5 12H11.5L8 -6Z" fill="${shade(shade(c))}" ${o()}/>`,
      gear: limb("M-10.5 5L-14 -0.5", STEEL, 1.3) + limb("M10.5 5L14 -0.5", STEEL, 1.3),
    }),
  sorcerer: (c) =>
    person(c, {
      robe: true,
      head: `<path d="M-7 -15.5L0.5 -24.5L7 -15.5Z" fill="${c}" ${o()}/><ellipse cy="-15.5" rx="8.6" ry="2" fill="${shade(c)}" ${o(1.2)}/>`,
      gear: limb("M12 14V-15", WOOD, 1.8) + `<circle cx="12" cy="-17" r="3.2" fill="${GOLD}" ${o(1)}/>`,
    }),
  priest: (c) =>
    person(c, {
      robe: true,
      gear: `<circle cy="0.5" r="3" fill="${GOLD}" ${o(1)}/><path d="M-4 5.5H4M0 5.5V12" stroke="${GOLD}" stroke-width="1.6"/>`,
    }),
  noble: (c) =>
    person(c, {
      robe: true,
      behind: `<path d="M-8 -6L-12.5 13H12.5L8 -6Z" fill="#7a1f2b" ${o()}/>`,
      head: HAIR + `<path d="M-5 -16.3V-20.6L-2.5 -18.4L0 -21.2L2.5 -18.4L5 -20.6V-16.3Z" fill="${GOLD}" ${o(1)}/>`,
      gear: `<path d="M0 -7V13" stroke="${GOLD}" stroke-width="1.6"/>`,
    }),
  brute: (c) =>
    `<g transform="translate(0,-1.5) scale(1.15)">` +
    limb("M-4.5 7L-5.5 14M4.5 7L5.5 14", DARK, 3.8) +
    limb("M-10 -3L-13.5 6M10 -3L13.5 4", "#c9a878", 4.2) +
    `<path d="M-10.5 -5Q0 -10 10.5 -5L8.5 4H-8.5Z" fill="#c9a878" ${o()}/>` +
    `<path d="M-8.6 3H8.6L9.5 9.5H-9.5Z" fill="${c}" ${o()}/>` +
    `<circle cy="-11" r="4.4" fill="#c9a878" ${o()}/>` +
    dot(-1.7, -11, 0.8, INK) +
    dot(1.7, -11, 0.8, INK) +
    `<path d="M-2 -8.6H2" ${o(1)}/>` +
    limb("M13.5 4L17 -10", WOOD, 4) +
    `</g>`,
  undead: (c) =>
    limb("M-3 7L-4.5 14M3 7L4.5 14", BONE, 1.8) +
    limb("M-6 -5L-10 4M6 -5L10 4", BONE, 1.8) +
    limb("M0 -7V7M-5 -4H5M-5.5 -0.8H5.5M-4.5 2.4H4.5M-4 7H4", BONE, 1.7) +
    `<path d="M-9 -7Q-12 4 -10 13L-7.5 9L-6.5 13L-6 -6Z" fill="${shade(c)}" ${o(1.1)}/>` +
    `<circle cy="-12.5" r="5.6" fill="${BONE}" ${o()}/>` +
    dot(-2.2, -13, 1.5, INK) +
    dot(2.2, -13, 1.5, INK) +
    `<path d="M-2.2 -9.3H2.2M-0.8 -10.2V-8.4M0.8 -10.2V-8.4" stroke="${INK}" stroke-width="0.8"/>`,
  demon: (c) =>
    mirror(`<path d="M-6 -4L-19 -15L-16.5 -5L-20 1L-13 1.5L-8 6Z" fill="#4a2a4e" ${o()}/>`) +
    limb("M5 9Q14 13 15 5", "#6a3d6e", 2) +
    person("#6a3d6e", {
      skin: "#8c5590",
      head:
        limb("M-4 -16.5Q-8 -19 -7 -23M4 -16.5Q8 -19 7 -23", BONE, 1.4) +
        dot(-2, -12.3, 1.2, GOLD) +
        dot(2, -12.3, 1.2, GOLD) +
        `<path d="M-8.5 2.5H8.5L8.5 5H-8.5Z" fill="${c}"/>`,
    }),
  beast: () => {
    const fur = "#8d7b63";
    return (
      limb("M-11 2Q-17 -1 -15.5 -8", fur, 2.4) +
      limb("M-8 7L-9 14.5M-3 8L-3 14.5M5 8L5 14.5M9 7L10.5 14.5", fur, 2.6) +
      `<ellipse cx="-1" cy="4" rx="11" ry="5.8" fill="${fur}" ${o()}/>` +
      `<path d="M7 -1L9 -8.5L12 -4L16 -7.5L16.5 -1L20.5 2.5L15 5.8L9 5Z" fill="${fur}" ${o()}/>` +
      dot(14.3, -0.6, 1, INK) +
      `<path d="M16 3.6L19 3" stroke="${INK}" stroke-width="0.9"/>`
    );
  },
  mount: () => {
    const hide = "#9a6b3f";
    return (
      limb("M-12 0Q-16.5 4 -15 11", DARK, 2.2) +
      limb("M-9 5L-9.5 14.5M-4 6L-4 14.5M5 6L5 14.5M9 5L9.5 14.5", hide, 2.6) +
      `<ellipse cx="-1" cy="1.5" rx="11" ry="5.6" fill="${hide}" ${o()}/>` +
      `<path d="M5.5 -1L9.5 -12.5L12.5 -16L13.8 -12.5L19 -9.5L17.5 -6L13 -7L11 2Z" fill="${hide}" ${o()}/>` +
      limb("M9.3 -11.5L6.6 -2", DARK, 1.6) +
      dot(14.2, -10.6, 0.9, INK) +
      `<rect x="-6" y="-5.2" width="9" height="4.4" rx="1.6" fill="#7a1f2b" ${o(1)}/>`
    );
  },
  flyer: () => {
    const feather = "#6f5d4c";
    return (
      `<g transform="translate(0,-4)">` +
      mirror(`<path d="M0 0Q-7 -14 -20 -8Q-14 -5 -15 0.5Q-9 -1.5 -6 6Z" fill="${feather}" ${o()}/>`) +
      `<path d="M-3.5 7L0 14L3.5 7Z" fill="${feather}" ${o(1.2)}/>` +
      `<ellipse cy="2" rx="4.2" ry="7" fill="#85715d" ${o()}/>` +
      `<circle cy="-6.5" r="3.5" fill="#85715d" ${o()}/>` +
      `<path d="M-1.3 -5.4L0 -1.6L1.3 -5.4Z" fill="${GOLD}" ${o(0.8)}/>` +
      dot(-1.4, -7.2, 0.7, INK) +
      dot(1.4, -7.2, 0.7, INK) +
      `</g>`
    );
  },
  serpent: () => {
    const scale = "#7d9a45";
    return (
      limb("M-13 12.5Q0 17 11 12Q15.5 6 4 5Q-9 4 -8 -3Q-7 -10 2 -11", scale, 4.6) +
      `<path d="M9.5 -11.6L14 -13M9.5 -11.6L14 -10" stroke="#a5301f" stroke-width="1" stroke-linecap="round"/>` +
      `<ellipse cx="5" cy="-11.5" rx="4.8" ry="3.3" fill="${scale}" ${o()}/>` +
      dot(6.2, -12.4, 0.9, INK)
    );
  },
  insect: () =>
    mirror(`<path d="M-4 1L-13 -6L-17 0M-5 4.5L-15.5 3L-18.5 9M-5 8L-14 11.5L-15 16M-3 -3L-8 -11L-12 -12" fill="none" ${o(1.8)}/>`) +
    `<ellipse cy="7" rx="7.2" ry="8" fill="#4b443e" ${o()}/>` +
    `<path d="M0 2L3 7L0 12L-3 7Z" fill="#a5301f"/>` +
    `<circle cy="-3.5" r="4.6" fill="#3a3430" ${o()}/>` +
    dot(-1.8, -4.6, 1, "#d8452c") +
    dot(1.8, -4.6, 1, "#d8452c"),
};

/**
 * One figure on its base. The base carries the colour of the side; the figure says what it is.
 * `scale` shrinks it when several share a square.
 */
export function figureSvg(figure: Figure, color: string, scale = 1): string {
  const base =
    `<ellipse cy="15.5" rx="15" ry="5.6" fill="${color}" stroke="#fff8e6" stroke-width="2"/>` +
    `<ellipse cy="15.5" rx="16.2" ry="6.8" fill="none" stroke="${INK}" stroke-width="1.2"/>`;
  const body = base + (FIGURES[figure] ?? FIGURES.person)(color);
  return scale === 1 ? body : `<g transform="scale(${scale})">${body}</g>`;
}

const flame = (x: number, y: number, s: number) =>
  `<path transform="translate(${x},${y}) scale(${s})" d="M0 -15Q10 -3 6 6Q3 11 0 11Q-3 11 -6 6Q-10 -3 0 -15Z" fill="#e8872a" stroke="#b8501a" stroke-width="${1 / s}"/>` +
  `<path transform="translate(${x},${y}) scale(${s})" d="M0 -4Q4 3 2 7.5Q0 9.5 -2 7.5Q-4 3 0 -4Z" fill="#f6d24a"/>`;

/** Small pictures for things in a room, centred on (0,0) within one square. */
export const FEATURE: Record<FeatureKind, string> = {
  stairs:
    `<path d="M-17 15V9H-9V3H-1V-3H7V-9H17V15Z" fill="#d9d2c2" ${o(1.5)}/>` +
    `<path d="M-9 9V15M-1 3V15M7 -3V15" stroke="${INK}" stroke-width="1" stroke-opacity="0.5"/>`,
  table:
    `<rect x="-14" y="-1" width="3.4" height="14" fill="${WOOD}" ${o(1.2)}/><rect x="10.6" y="-1" width="3.4" height="14" fill="${WOOD}" ${o(1.2)}/>` +
    `<rect x="-17" y="-6" width="34" height="5.5" rx="1.2" fill="#a8763c" ${o()}/>` +
    `<rect x="3" y="-12" width="5" height="6" rx="1" fill="${STEEL}" ${o(1)}/><ellipse cx="-7" cy="-7" rx="5" ry="1.6" fill="${BONE}" ${o(1)}/>`,
  chest:
    `<rect x="-13.5" y="-2" width="27" height="14" rx="1.6" fill="#a06a2c" ${o()}/>` +
    `<path d="M-13.5 -2Q-13.5 -12 0 -12Q13.5 -12 13.5 -2Z" fill="#b8803a" ${o()}/>` +
    `<path d="M-7.5 -10.4V12M7.5 -10.4V12" stroke="${DARK}" stroke-width="2"/>` +
    `<rect x="-2.6" y="-4.4" width="5.2" height="6" rx="1" fill="${GOLD}" ${o(1)}/>`,
  pillar:
    `<rect x="-7" y="-13" width="14" height="26" fill="#cbc4b4" ${o()}/>` +
    `<path d="M-2.4 -13V13M2.4 -13V13" stroke="${INK}" stroke-width="0.8" stroke-opacity="0.5"/>` +
    `<rect x="-10.5" y="-17.5" width="21" height="4.8" rx="1" fill="${STONE}" ${o()}/><rect x="-10.5" y="12.7" width="21" height="4.8" rx="1" fill="${STONE}" ${o()}/>`,
  barrel:
    `<path d="M-9 -13Q-13.5 0 -9 13H9Q13.5 0 9 -13Z" fill="#9a6a34" ${o()}/>` +
    `<path d="M-10.6 -7H10.6M-10.6 7H10.6" stroke="${DARK}" stroke-width="2.2"/><path d="M-3.5 -13V13M3.5 -13V13" stroke="${INK}" stroke-width="0.7" stroke-opacity="0.5"/>`,
  bed:
    `<rect x="-18" y="-10" width="4" height="22" rx="1" fill="${WOOD}" ${o(1.2)}/><rect x="14.5" y="2" width="3.5" height="10" rx="1" fill="${WOOD}" ${o(1.2)}/>` +
    `<rect x="-14" y="0" width="29" height="8.5" rx="1.5" fill="${BONE}" ${o()}/>` +
    `<rect x="-3" y="-0.8" width="18" height="10" rx="1.5" fill="#8c2f22" ${o()}/>` +
    `<ellipse cx="-9" cy="-0.6" rx="4.6" ry="2.8" fill="#fffaf0" ${o(1)}/>`,
  fire: limb("M-12 14L9 9M-9 9L12 14", WOOD, 3) + flame(0, 0, 1),
  statue:
    `<rect x="-11" y="9.5" width="22" height="7" rx="1" fill="${STONE}" ${o()}/>` +
    limb("M5.5 -4L10 -13", "#a39b8b", 2.6) +
    `<path d="M-6 -6Q0 -8.5 6 -6L7 9.5H-7Z" fill="#a39b8b" ${o()}/><circle cy="-11.5" r="4.6" fill="#a39b8b" ${o()}/>`,
  altar:
    `<rect x="-12" y="1" width="24" height="13" fill="#cfc8b7" ${o()}/>` +
    `<rect x="-16.5" y="-4" width="33" height="5.5" rx="1" fill="#e3dccb" ${o()}/>` +
    `<circle cy="7.5" r="3.4" fill="none" stroke="#8c2f22" stroke-width="1.8"/>` +
    `<rect x="-13" y="-10" width="3" height="6" fill="${BONE}" ${o(0.9)}/><rect x="10" y="-10" width="3" height="6" fill="${BONE}" ${o(0.9)}/>` +
    flame(-11.5, -13, 0.28) +
    flame(11.5, -13, 0.28),
  well:
    `<rect x="-13" y="-13" width="2.8" height="16" fill="${WOOD}" ${o(1)}/><rect x="10.2" y="-13" width="2.8" height="16" fill="${WOOD}" ${o(1)}/>` +
    `<path d="M-16.5 -12L0 -19.5L16.5 -12Z" fill="#8c4a2b" ${o()}/>` +
    `<path d="M0 -12V-5" stroke="${INK}" stroke-width="0.9"/><rect x="-2.6" y="-5" width="5.2" height="4.6" fill="${WOOD}" ${o(0.9)}/>` +
    `<rect x="-13.5" y="2" width="27" height="12.5" rx="2" fill="${STONE}" ${o()}/>` +
    `<path d="M-13.5 8H13.5M-5 2V8M5 2V8M0 8V14.5M-9 8V14.5M9 8V14.5" stroke="${INK}" stroke-width="0.8" stroke-opacity="0.55"/>`,
  tree:
    `<rect x="-2.6" y="4" width="5.2" height="13" fill="#6b4a26" ${o(1.2)}/>` +
    `<circle cx="-7" cy="-2" r="8" fill="#5f8a3c" stroke="#3f6426" stroke-width="1.4"/><circle cx="7" cy="-2" r="8" fill="#5f8a3c" stroke="#3f6426" stroke-width="1.4"/>` +
    `<circle cy="-8" r="10.5" fill="#679443" stroke="#3f6426" stroke-width="1.4"/><circle cx="-3.5" cy="-11" r="4.5" fill="#7fae55"/>`,
  rock:
    `<path d="M-15 12L-11 -5L0 -11L12 -4L16 12Z" fill="#9a9488" ${o(1.5)}/>` +
    `<path d="M0 -11L2 2L16 12M2 2L-15 12" fill="none" stroke="${INK}" stroke-width="0.9" stroke-opacity="0.55"/>`,
  throne:
    `<path d="M-10.5 6V-13Q0 -20 10.5 -13V6Z" fill="${WOOD}" ${o()}/>` +
    `<path d="M-6.5 3V-10.5Q0 -15 6.5 -10.5V3Z" fill="#a5301f" ${o(1)}/>` +
    `<rect x="-13" y="1" width="26" height="6" rx="1.5" fill="#a5301f" ${o()}/>` +
    `<rect x="-13" y="7" width="4" height="9" fill="${WOOD}" ${o(1.2)}/><rect x="9" y="7" width="4" height="9" fill="${WOOD}" ${o(1.2)}/>` +
    dot(-10.5, -14, 2, GOLD) +
    dot(10.5, -14, 2, GOLD),
  crate:
    `<rect x="-13" y="-11" width="26" height="24" rx="1" fill="#b08448" ${o()}/>` +
    `<path d="M-13 -11L13 13M13 -11L-13 13" stroke="${DARK}" stroke-width="2"/><rect x="-13" y="-11" width="26" height="24" rx="1" fill="none" stroke="${DARK}" stroke-width="3"/>` +
    `<rect x="-13" y="-11" width="26" height="24" rx="1" fill="none" ${o(1)}/>`,
  bookshelf:
    `<rect x="-15" y="-16" width="30" height="32" fill="${WOOD}" ${o()}/>` +
    `<rect x="-12.5" y="-13.5" width="25" height="12.5" fill="${DARK}"/><rect x="-12.5" y="1.5" width="25" height="12.5" fill="${DARK}"/>` +
    [0, 15]
      .map(
        (dy) =>
          `<rect x="-11.5" y="${-11.5 + dy}" width="4" height="10.5" fill="#8c2f22"/><rect x="-7" y="${-10 + dy}" width="3.4" height="9" fill="#2b6f8e"/>` +
          `<rect x="-3" y="${-12 + dy}" width="4.4" height="11" fill="#4c8748"/><rect x="2" y="${-10.5 + dy}" width="3.4" height="9.5" fill="${GOLD}"/>` +
          `<rect x="6" y="${-11.5 + dy}" width="5" height="10.5" fill="#6a3d6e"/>`,
      )
      .join(""),
  coffin:
    `<path d="M-7 -17H7L11.5 -8L7 17H-7L-11.5 -8Z" fill="#7a5530" ${o()}/>` +
    `<path d="M-4.2 -13.5H4.2L7.6 -7.6L4.4 13.5H-4.4L-7.6 -7.6Z" fill="none" stroke="${INK}" stroke-width="0.9" stroke-opacity="0.6"/>` +
    `<path d="M0 -9V5M-4 -4.5H4" stroke="${GOLD}" stroke-width="2"/>`,
  cauldron:
    limb("M-8 11L-11 16M8 11L11 16", DARK, 2) +
    `<path d="M-14 -5Q-15 13 0 13Q15 13 14 -5Z" fill="#3d3a38" ${o()}/>` +
    `<ellipse cy="-5" rx="14.5" ry="4" fill="#6fa64a" ${o()}/>` +
    `<circle cx="-5" cy="-10.5" r="2.4" fill="#8fc266" ${o(0.9)}/><circle cx="4" cy="-14" r="1.7" fill="#8fc266" ${o(0.9)}/><circle cx="2" cy="-5.5" r="1.6" fill="#a8d67f"/>`,
  treasure:
    `<path d="M-17 14Q-13 0 -4 -3Q3 -11 9 -2Q16 2 17 14Z" fill="${GOLD}" ${o()}/>` +
    `<ellipse cx="-6" cy="5" rx="3.4" ry="1.6" fill="#f6e08a" ${o(0.8)}/><ellipse cx="6" cy="8" rx="3.4" ry="1.6" fill="#f6e08a" ${o(0.8)}/><ellipse cx="2" cy="0" rx="3.4" ry="1.6" fill="#f6e08a" ${o(0.8)}/>` +
    `<path d="M-1 -11L1.5 -7.5L-1 -4L-3.5 -7.5Z" fill="#c8323c" ${o(0.9)}/><path d="M10 2.5L12 5L10 7.5L8 5Z" fill="#3c8fd0" ${o(0.9)}/>` +
    `<path d="M-12 -9V-4M-14.5 -6.5H-9.5M13 -12V-8M11 -10H15" stroke="#fff8e6" stroke-width="1.3" stroke-linecap="round"/>`,
  bones:
    limb("M-14 13L10 3M-10 3L14 13", BONE, 2.4) +
    `<path d="M-7.5 -6A7.5 7.5 0 1 1 7.5 -6Q7.5 -1 4.5 0.5V4H-4.5V0.5Q-7.5 -1 -7.5 -6Z" fill="${BONE}" ${o()}/>` +
    dot(-3, -6, 2, INK) +
    dot(3, -6, 2, INK) +
    `<path d="M0 -3L1.2 -0.6H-1.2ZM-2 1V4M0 1V4M2 1V4" fill="${INK}" stroke="${INK}" stroke-width="0.8"/>`,
  tent:
    `<path d="M0 -16L17 14H-17Z" fill="#c9b27c" ${o()}/>` +
    `<path d="M0 -16L5.5 14H-5.5Z" fill="${DARK}" ${o(1)}/>` +
    `<path d="M0 -16V-20M-17 14L-20 16M17 14L20 16" ${o(1.3)}/><path d="M0 -20L5 -18.3L0 -16.8Z" fill="#a5301f" ${o(0.8)}/>`,
  boat:
    limb("M-4 1L-19 11M6 1L19 12", WOOD, 1.5) +
    `<path d="M-19 -2Q-13 12 0 12Q13 12 19 -2Z" fill="#9a6a34" ${o()}/>` +
    `<path d="M-17 2.5H17M-10 -2V2.5M3 -2V2.5" stroke="${INK}" stroke-width="0.9" stroke-opacity="0.6"/>` +
    `<path d="M-19 -2H19" ${o(2.2)}/>`,
  cart:
    limb("M14 2L21 -5", WOOD, 2) +
    `<path d="M-16 -8H14L12 5H-14Z" fill="#a8763c" ${o()}/><path d="M-6.5 -8L-6 5M3.5 -8L3 5" stroke="${INK}" stroke-width="0.9" stroke-opacity="0.6"/>` +
    `<circle cx="-8" cy="9" r="7" fill="#7a5530" ${o()}/><circle cx="-8" cy="9" r="1.8" fill="${STEEL}" ${o(0.8)}/>` +
    `<path d="M-8 2V16M-15 9H-1M-13 4L-3 14M-3 4L-13 14" stroke="${INK}" stroke-width="0.8"/>`,
  cage:
    `<rect x="-13" y="-12" width="26" height="25" fill="#2a1f14" fill-opacity="0.18"/>` +
    `<path d="M-9 -12V13M-3 -12V13M3 -12V13M9 -12V13" stroke="${INK}" stroke-width="3.2"/><path d="M-9 -12V13M-3 -12V13M3 -12V13M9 -12V13" stroke="${STEEL}" stroke-width="1.6"/>` +
    `<rect x="-14.5" y="-15" width="29" height="4.5" rx="1" fill="#7c858b" ${o()}/><rect x="-14.5" y="12" width="29" height="4.5" rx="1" fill="#7c858b" ${o()}/>` +
    `<path d="M0 -15V-19" ${o(1.4)}/><circle cy="-20" r="1.8" fill="none" ${o(1.2)}/>`,
  fountain:
    `<path d="M0 -4Q-9 -16 -11 -2M0 -4Q9 -16 11 -2M0 -4V-15" fill="none" stroke="#7fb0c4" stroke-width="2" stroke-linecap="round"/>` +
    `<rect x="-2.6" y="-5" width="5.2" height="9" fill="${STONE}" ${o(1.2)}/>` +
    `<ellipse cy="5" rx="16.5" ry="5" fill="#7fb0c4" ${o()}/>` +
    `<path d="M-16.5 5Q-16 15 0 15Q16 15 16.5 5Q8 10.5 0 10.5Q-8 10.5 -16.5 5Z" fill="${STONE}" ${o()}/>`,
  lever:
    `<rect x="-11" y="7" width="22" height="8" rx="2" fill="#7c858b" ${o()}/>` +
    limb("M0 9L8 -11", STEEL, 2.4) +
    `<circle cx="8.6" cy="-12.5" r="4" fill="#a5301f" ${o()}/><path d="M-4 9.5H4" ${o(2)}/>`,
  other: `<path d="M0 -13L13 0L0 13L-13 0Z" fill="${GOLD}" ${o(1.5)}/><circle r="3" fill="${INK}"/>`,
};
