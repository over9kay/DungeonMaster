import { expect, test } from "vitest";
import type { Lane, ServerMsg } from "../shared/protocol.ts";
import { guestMaySend, forGuest } from "../server/door.ts";
import { Seats, guestName } from "../server/seats.ts";

const lanes: Lane[] = [
  { id: 1, label: "Zara", heroName: "Zara", playerName: null },
  { id: 2, label: "Brannoch", heroName: "Brannoch", playerName: null },
];
const here = () => true;
const evening = (folder: string) => ({ type: "evening", folder }) as unknown as ServerMsg;
const campaigns = { type: "campaigns" } as unknown as ServerMsg;

test("a guest sits down as one character, and a taken character is not given twice", () => {
  const seats = new Seats();
  expect(seats.of("anna@example.com")).toBeNull();
  expect(seats.sit("anna@example.com", 1, lanes, here)).toBe(true);
  expect(seats.sit("ben@example.com", 1, lanes, here)).toBe(false);
  expect(seats.sit("ben@example.com", 9, lanes, here)).toBe(false);
  expect(seats.sit("ben@example.com", 2, lanes, here)).toBe(true);
  expect(seats.list()).toEqual([
    { laneId: 1, name: "anna" },
    { laneId: 2, name: "ben" },
  ]);
  // The other guests learn a name, never the address.
  expect(JSON.stringify(seats.list())).not.toContain("@");
  expect(guestName("anna@example.com")).toBe("anna");
});

test("a seat left behind by a closed page can be taken; standing up frees it", () => {
  const seats = new Seats();
  seats.sit("anna@example.com", 1, lanes, here);
  expect(seats.sit("ben@example.com", 1, lanes, () => false)).toBe(true);
  expect(seats.of("anna@example.com")).toBeNull();
  expect(seats.sit("ben@example.com", null, lanes, here)).toBe(true);
  expect(seats.list()).toEqual([]);
});

test("what a guest said waits for the host, and goes with the round or with the seat", () => {
  const seats = new Seats();
  seats.sit("anna@example.com", 1, lanes, here);
  seats.sit("ben@example.com", 2, lanes, here);
  seats.hold(1, "I listen at the door.");
  seats.hold(2, "I keep watch.");
  expect(seats.waiting(1)).toBe("I listen at the door.");
  expect(seats.held()).toHaveLength(2);
  // Said again, differently; and taken back.
  seats.hold(1, "I knock.");
  expect(seats.waiting(1)).toBe("I knock.");
  seats.hold(2, "");
  expect(seats.waiting(2)).toBeNull();
  // The host sends the round with lane 1 in it.
  expect(seats.sent([0, 1, 2])).toEqual([1]);
  expect(seats.guestsOf([1])).toEqual(["anna@example.com"]);
  expect(seats.waiting(1)).toBeNull();
  // Changing character leaves no words behind in the old box.
  seats.hold(1, "I wait.");
  seats.sit("anna@example.com", null, lanes, here);
  expect(seats.held()).toEqual([]);
});

test("the seats end with their evening", () => {
  const seats = new Seats();
  expect(seats.follow(evening("coast"))).toBe(false);
  seats.sit("anna@example.com", 1, lanes, here);
  seats.hold(1, "I wait.");
  // The same evening told again (a window came back): nothing changes.
  expect(seats.follow(evening("coast"))).toBe(false);
  expect(seats.follow({ type: "busy" } as unknown as ServerMsg)).toBe(false);
  expect(seats.of("anna@example.com")).toBe(1);
  expect(seats.follow(campaigns)).toBe(true);
  expect(seats.of("anna@example.com")).toBeNull();
  expect(seats.held()).toEqual([]);
});

test("a guest may sit down and hears who sits where, but not what other guests said to the host", () => {
  expect(guestMaySend("sit")).toBe(true);
  expect(forGuest({ type: "seats", seats: [] })).toEqual({ type: "seats", seats: [] });
  expect(forGuest({ type: "guestLine", laneId: 1, text: "x" })).toBeNull();
});
