// src/lib/venues/cursor.test.ts
import { describe, expect, it } from "vitest";
import {
  decodePriceCursor,
  decodeVenueCursor,
  encodePriceCursor,
  encodeVenueCursor,
} from "./cursor";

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

describe("price cursor", () => {
  it.each([
    { price: { amount: 80, unit: "hour" as const }, name: 'Ə|"x', id },
    { price: { amount: 10000, unit: "visit" as const }, name: "ə".repeat(80), id },
    { price: null, name: "Riverside", id },
  ])("survives a round trip within the query limit: $price", (c) => {
    const cursor = encodePriceCursor(c);
    expect(decodePriceCursor(cursor)).toEqual(c);
    expect(cursor.length).toBeLessThanOrEqual(500);
  });
  it("is not a cursor of the other order, and the other way round", () => {
    expect(decodeVenueCursor(encodePriceCursor({ price: null, name: "a", id }))).toBeNull();
    expect(decodePriceCursor(encodeVenueCursor({ name: "a", id }))).toBeNull();
  });
  it.each([
    ["garbage", "not a cursor"],
    ["an unknown unit", raw(["day", 80, "a", id])],
    ["a unit without an amount", raw(["hour", null, "a", id])],
    ["an amount without a unit", raw([null, 80, "a", id])],
    ["an amount Postgres can't read as a price", raw(["hour", 1e12, "a", id])],
    ["an amount that is not whole", raw(["hour", 1.5, "a", id])],
    ["a bad id", raw(["hour", 80, "a", "nope"])],
    ["a NUL in the name", raw(["hour", 80, "a\u0000", id])],
  ])("refuses %s", (_, s) => {
    expect(decodePriceCursor(s)).toBeNull();
  });
});
