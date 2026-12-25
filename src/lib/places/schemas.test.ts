import { describe, expect, it } from "vitest";
import { optionalGooglePlace, placeIdSchema, searchPlacesSchema } from "./schemas";

const SESSION = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const ok = (query: object) => searchPlacesSchema.safeParse(query).success;

describe("searchPlacesSchema", () => {
  it("reads the text, where to look first and the session", () => {
    const query = { q: "  sahil ", near: "40.4093,49.8671", session: SESSION };
    expect(searchPlacesSchema.parse(query)).toEqual({
      q: "sahil",
      near: { lat: 40.4093, lng: 49.8671 },
      session: SESSION,
    });
    expect(searchPlacesSchema.parse({ q: "sahil" })).toEqual({ q: "sahil" });
  });
  it.each(["", "sa", " sa ", "a".repeat(81), "sah\u0000il"])("refuses the text %j", (q) =>
    expect(ok({ q })).toBe(false),
  );
  it.each(["", "40.4", "40.4,", "40.4,49.8,1", "north,east", "91,49.8", "40.4,181"])(
    "refuses near=%s",
    (near) => expect(ok({ q: "sahil", near })).toBe(false),
  );
  it("refuses a session that Google couldn't read", () => {
    expect(ok({ q: "sahil", session: "mine" })).toBe(false);
  });
});

it("takes Google's ids, and nothing that would change the address asked for", () => {
  expect(placeIdSchema.safeParse("ChIJ-_9aB").success).toBe(true);
  for (const id of ["", "a/b", "../x", "a?b", "a b", "a".repeat(501)]) {
    expect(placeIdSchema.safeParse(id).success).toBe(false);
  }
});

it("reads no place on Google Maps as null", () => {
  expect(optionalGooglePlace.parse(undefined)).toBeNull();
  expect(optionalGooglePlace.parse(null)).toBeNull();
  expect(optionalGooglePlace.safeParse({ id: "ChIJ1" }).success).toBe(false);
});
