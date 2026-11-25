import { expect, test } from "vitest";
import { isLocalHost, isLocalOrigin } from "../server/origin.ts";

test("the table's own page may connect", () => {
  expect(isLocalOrigin("http://localhost:4747", 4747)).toBe(true);
  expect(isLocalOrigin("http://127.0.0.1:4747", 4747)).toBe(true);
});

test("other websites, other ports and missing origins may not", () => {
  expect(isLocalOrigin("https://evil.example", 4747)).toBe(false);
  expect(isLocalOrigin("http://localhost:3000", 4747)).toBe(false);
  expect(isLocalOrigin("http://localhost.evil.example:4747", 4747)).toBe(false);
  expect(isLocalOrigin(undefined, 4747)).toBe(false);
  expect(isLocalOrigin("null", 4747)).toBe(false);
});

test("only local host headers are served", () => {
  expect(isLocalHost("localhost:4747", 4747)).toBe(true);
  expect(isLocalHost("127.0.0.1:4747", 4747)).toBe(true);
  expect(isLocalHost("evil.example:4747", 4747)).toBe(false);
  expect(isLocalHost(undefined, 4747)).toBe(false);
});
