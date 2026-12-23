// src/lib/venues/cursor.test.ts
import { describe, expect, it } from "vitest";
import { decodeVenueCursor, encodeVenueCursor } from "./cursor";

const id = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const raw = (v: unknown) => Buffer.from(JSON.stringify(v), "utf8").toString("base64url");

describe("venue cursor", () => {
  it("survives a round trip", () => {
    const c = { name: 'Ə|"x', id };
    expect(decodeVenueCursor(encodeVenueCursor(c))).toEqual(c);
  });
  it("fits the query limit for the longest name", () => {
    expect(encodeVenueCursor({ name: "ə".repeat(80), id }).length).toBeLessThanOrEqual(500);
  });
  it.each([
    ["garbage", "not a cursor"],
    ["an empty string", ""],
    ["another shape", raw({ name: "a", id })],
    ["a missing id", raw(["a"])],
    ["an extra part", raw(["a", id, "b"])],
    ["a name that is not text", raw([1, id])],
    ["a bad id", raw(["a", "nope"])],
    ["a NUL in the name", raw(["a\u0000", id])],
  ])("refuses %s", (_, s) => {
    expect(decodeVenueCursor(s)).toBeNull();
  });
});
