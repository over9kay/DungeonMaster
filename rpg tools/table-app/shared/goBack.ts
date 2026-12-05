import type { ChatItem } from "./protocol.ts";

/**
 * Which point a chat message leads back to. Points are chat lengths at the end of finished
 * GM turns. A GM message leads to the end of its own turn (the story as it stood once the
 * GM had finished speaking); a players' message leads to just before it was sent. Null when
 * there is no such point, or when going there would undo nothing.
 */
export function pointFor(chat: ChatItem[], points: number[], itemId: string): number | null {
  const i = chat.findIndex((c) => c.id === itemId);
  if (i === -1) return null;
  const item = chat[i];
  if (item.kind === "players") {
    const before = points.filter((p) => p <= i);
    return before.length ? Math.max(...before) : null;
  }
  if (item.kind !== "gm") return null;
  const after = points.filter((p) => p > i);
  if (!after.length) return null;
  const p = Math.min(...after);
  // The point must close this message's own turn, and something of the story must come
  // after it (a mere notice from the Table is nothing to undo).
  if (!chat.slice(p).some((c) => c.kind !== "notice") || chat.slice(i + 1, p).some((c) => c.kind === "players")) return null;
  return p;
}
