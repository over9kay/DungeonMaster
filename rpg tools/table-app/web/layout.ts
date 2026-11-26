// The widths of the table's three areas: the players on the left, the GM's story in the
// middle (it takes what is left), maps and pictures on the right.

export interface Widths {
  players: number;
  side: number;
}

export const DEFAULT_WIDTHS: Widths = { players: 340, side: 380 };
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

export function loadWidths(): Widths {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && Number.isFinite(raw.players) && Number.isFinite(raw.side)) return { players: raw.players, side: raw.side };
  } catch {
    // nothing remembered
  }
  return DEFAULT_WIDTHS;
}

export function saveWidths(w: Widths): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(w));
  } catch {
    // private browsing: the widths just do not survive a reload
  }
}
