import type { Lane, Seat, ServerMsg } from "../shared/protocol.ts";

/** A guest's name at the table: what stands before the @ of their email. The whole address is the host's to know. */
export function guestName(email: string): string {
  return email.split("@")[0] || email;
}

/**
 * Who of the guests plays which character this evening, and what each has said that the host has not sent yet.
 * A guest sits down as one character and from then on plays only that one: their words, their dice, their numbers.
 * The seats belong to one evening; another evening starts with every seat free.
 */
export class Seats {
  /** email → the lane of their character. */
  private byGuest = new Map<string, number>();
  /** lane → what its guest said, waiting for the host to send the round. */
  private said = new Map<number, string>();
  /** The evening the seats belong to: its folder. */
  private evening: string | null = null;

  /** The lane this guest plays, or null. */
  of(email: string): number | null {
    return this.byGuest.get(email) ?? null;
  }

  /**
   * Sits a guest down as a character (or, with null, lets them stand up). False when that character is not at the
   * table, or is played by another guest who has a page open: a seat left behind by a closed page can be taken.
   */
  sit(email: string, laneId: number | null, lanes: Lane[], here: (email: string) => boolean): boolean {
    const had = this.byGuest.get(email);
    if (laneId === null) {
      if (had !== undefined) this.said.delete(had);
      this.byGuest.delete(email);
      return true;
    }
    if (!lanes.some((l) => l.id === laneId)) return false;
    for (const [other, lane] of this.byGuest) {
      if (lane !== laneId || other === email) continue;
      if (here(other)) return false;
      this.byGuest.delete(other);
    }
    if (had !== undefined && had !== laneId) this.said.delete(had);
    this.byGuest.set(email, laneId);
    return true;
  }

  /** The host takes a character back: its guest stands up, and what they said for it is gone. Returns that guest, or null. */
  free(laneId: number): string | null {
    const guest = this.guestsOf([laneId])[0] ?? null;
    if (guest) this.byGuest.delete(guest);
    this.said.delete(laneId);
    return guest;
  }

  /** The taken seats, in lane order. */
  list(): Seat[] {
    return [...this.byGuest].map(([email, laneId]) => ({ laneId, name: guestName(email) })).sort((a, b) => a.laneId - b.laneId);
  }

  /** Keeps what a guest said until the host sends the round. Empty words take it back. */
  hold(laneId: number, text: string): void {
    if (text) this.said.set(laneId, text);
    else this.said.delete(laneId);
  }

  /** What this lane's guest said and the host has not sent yet, or null. */
  waiting(laneId: number | null): string | null {
    return laneId === null ? null : (this.said.get(laneId) ?? null);
  }

  /** Every line that waits, for a host's window that opens in the middle of a round. */
  held(): { laneId: number; text: string }[] {
    return [...this.said].map(([laneId, text]) => ({ laneId, text }));
  }

  /** The round went to the GM with these lanes in it: their lines wait no longer. Returns the lanes that had one. */
  sent(laneIds: number[]): number[] {
    return laneIds.filter((id) => this.said.delete(id));
  }

  /** The guests who play one of these lanes. */
  guestsOf(laneIds: number[]): string[] {
    return [...this.byGuest].filter(([, lane]) => laneIds.includes(lane)).map(([email]) => email);
  }

  /** Follows what the Table tells its windows: the seats end with their evening. True when they were just cleared. */
  follow(msg: ServerMsg): boolean {
    if (msg.type !== "campaigns" && msg.type !== "evening") return false;
    const now = msg.type === "evening" ? msg.folder : null;
    if (now === this.evening) return false;
    this.evening = now;
    const had = this.byGuest.size > 0 || this.said.size > 0;
    this.byGuest.clear();
    this.said.clear();
    return had;
  }
}
