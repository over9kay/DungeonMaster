// The sizes of the table's areas: the players on the left, the GM's story in the middle (it
// takes what is left), maps and pictures on the right, and across the bottom the frame where
// the whole table speaks as one.

export interface Widths {
  players: number;
  side: number;
}

/** Everything the players can resize: the two side widths and the height of the bottom frame. */
export interface Layout extends Widths {
  group: number;
}

export const DEFAULT_WIDTHS: Widths = { players: 340, side: 380 };
export const DEFAULT_LAYOUT: Layout = { ...DEFAULT_WIDTHS, group: 110 };
const MIN_GROUP = 72;
/** What must stay above the bottom frame: the bar at the top, the divider, and room to read and type. */
const ABOVE_GROUP = 320;

/** The height of the bottom frame as it fits into a window this high. */
export function fitGroup(wanted: unknown, tableHeight: number): number {
  const most = Math.max(MIN_GROUP, Math.round(tableHeight) - ABOVE_GROUP);
  const want = typeof wanted === "number" && Number.isFinite(wanted) ? Math.round(wanted) : DEFAULT_LAYOUT.group;
  return Math.min(most, Math.max(MIN_GROUP, want));
}

/** Dragging the divider above the bottom frame: moving it up (a negative distance) makes the frame higher. */
export function dragGroup(start: number, by: number, tableHeight: number): number {
  return fitGroup(fitGroup(start, tableHeight) - by, tableHeight);
}
export const SPLITTER = 8;
const MIN = { players: 220, chat: 320, side: 200 };
const KEY = "table.widths";

/** The widths as they fit into a window this wide: nothing narrower than is usable, the story never squeezed out. */
export function fitWidths(wanted: Widths, total: number): Widths {
  const clean = (n: unknown, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n) : fallback);
  let players = Math.max(MIN.players, clean(wanted?.players, DEFAULT_WIDTHS.players));
  let side = Math.max(MIN.side, clean(wanted?.side, DEFAULT_WIDTHS.side));
  let over = players + side - (total - MIN.chat - SPLITTER * 2);
  if (over > 0) {
    // The pictures give way first, then the players.
    const fromSide = Math.min(over, side - MIN.side);
    side -= fromSide;
    over -= fromSide;
    players -= Math.min(over, players - MIN.players);
  }
  return { players, side };
}

/** Dragging one divider by some pixels changes only the area it belongs to; the other keeps its width. */
export function dragWidths(start: Widths, edge: keyof Widths, by: number, total: number): Widths {
  const now = fitWidths(start, total);
  const other = edge === "players" ? now.side : now.players;
  const most = Math.max(MIN[edge], total - MIN.chat - SPLITTER * 2 - other);
  // The right divider grows the pictures when it moves left.
  const wanted = now[edge] + (edge === "players" ? by : -by);
  return { ...now, [edge]: Math.round(Math.min(most, Math.max(MIN[edge], wanted))) };
}

/** What was remembered, piece by piece: a missing or broken piece gets its usual size. */
export function readLayout(text: string | null): Layout {
  let raw: any = null;
  try {
    raw = JSON.parse(text ?? "null");
  } catch {
    // nothing usable remembered
  }
  const piece = (name: keyof Layout) => (raw && typeof raw[name] === "number" && Number.isFinite(raw[name]) ? raw[name] : DEFAULT_LAYOUT[name]);
  return { players: piece("players"), side: piece("side"), group: piece("group") };
}

export function loadLayout(): Layout {
  try {
    return readLayout(localStorage.getItem(KEY));
  } catch {
    return DEFAULT_LAYOUT;
  }
}

export function saveLayout(w: Layout): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(w));
  } catch {
    // private browsing: the widths just do not survive a reload
  }
}
