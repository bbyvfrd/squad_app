// src/lib/venues/schemas.test.ts
import { describe, expect, it } from "vitest";
import {
  listVenuesQuerySchema,
  photoOrderSchema,
  venueProfileSchema,
  venueSchema,
} from "./schemas";

const body = {
  name: "Sahil Park",
  sports: ["football"],
  city: "baku",
  address: "12 Shore Street, Sabail",
  phone: "+994 00 555 01 01",
};
const parse = (over: Record<string, unknown> = {}) => venueSchema.safeParse({ ...body, ...over });
const ok = (over: Record<string, unknown> = {}) => venueSchema.parse({ ...body, ...over });

describe("venueSchema phone", () => {
  it.each([
    ["+994 (00) 555-01-01", "+994005550101"],
    ["1234", "1234"],
    ["+123456789012345", "+123456789012345"],
  ])("stores %s as %s", (typed, stored) => {
    expect(ok({ phone: typed }).phone).toBe(stored);
  });
  it.each(["", "123", "abc", "+", "++994123", "1234567890123456", "12a45", "\u0000 1234"])(
    "refuses %j",
    (phone) => {
      expect(parse({ phone }).success).toBe(false);
    },
  );
});

describe("venueSchema price", () => {
  it("is null when missing or null", () => {
    expect(ok().price).toBeNull();
    expect(ok({ price: null }).price).toBeNull();
  });
  it.each([
    { amount: 1, unit: "hour" },
    { amount: 80, unit: "hour" },
    { amount: 10000, unit: "visit" },
  ])("accepts $amount per $unit", (price) => {
    expect(ok({ price }).price).toEqual(price);
  });
  it.each([
    { amount: 0, unit: "hour" },
    { amount: 10001, unit: "hour" },
    { amount: 12.5, unit: "hour" },
    { amount: 80 },
    { unit: "hour" },
    { amount: 80, unit: "day" },
  ])("refuses %j", (price) => {
    expect(parse({ price }).success).toBe(false);
  });
});

describe("venueSchema sports", () => {
  it("needs at least one known sport", () => {
    expect(parse({ sports: [] }).success).toBe(false);
    expect(parse({ sports: ["chess"] }).success).toBe(false);
  });
  it("keeps the app's order and drops repeats", () => {
    expect(ok({ sports: ["tennis", "football", "tennis"] }).sports).toEqual(["football", "tennis"]);
  });
});

describe("venueSchema amenities", () => {
  it("may be none, and keeps the app's order without repeats", () => {
    expect(ok().amenities).toEqual([]);
    expect(ok({ amenities: ["cafe", "parking", "cafe"] }).amenities).toEqual(["parking", "cafe"]);
  });
  it("refuses one the app doesn't know", () => {
    expect(parse({ amenities: ["helipad"] }).success).toBe(false);
  });
});

describe("photoOrderSchema", () => {
  const id = (n: number) => `0198F1B2-7c3a-7d4e-8f00-00000000000${n}`;
  const ids = (n: number) => Array.from({ length: n }, (_, i) => id(i));
  it("takes up to 8 photos, or none, in lower case as the database has them", () => {
    expect(photoOrderSchema.parse({ ids: ids(8) }).ids).toEqual(ids(8).map((v) => v.toLowerCase()));
    expect(photoOrderSchema.safeParse({ ids: [] }).success).toBe(true);
  });
  it.each([{}, { ids: ids(9) }, { ids: [id(1), id(1)] }, { ids: ["../other"] }])(
    "refuses %j",
    (body) => {
      expect(photoOrderSchema.safeParse(body).success).toBe(false);
    },
  );
});

describe("venueSchema text", () => {
  it.each([
    ["name", 80],
    ["address", 160],
    ["description", 1000],
  ])("limits %s to %i characters", (field, max) => {
    expect(parse({ [field]: "a".repeat(max) }).success).toBe(true);
    expect(parse({ [field]: "a".repeat(max + 1) }).success).toBe(false);
  });
  it.each(["name", "address", "city"])("needs a %s", (field) => {
    expect(parse({ [field]: "   " }).success).toBe(false);
    expect(parse({ [field]: undefined }).success).toBe(false);
  });
  it.each(["name", "address", "city", "description"])("refuses NUL in %s", (field) => {
    expect(parse({ [field]: "a\u0000b" }).success).toBe(false);
  });
  it("trims, and stores a letter and its mark as one character", () => {
    expect(ok({ name: "  Go\u0308y Arena " }).name).toBe("G\u00f6y Arena");
  });
  it("counts the characters it stores", () => {
    expect(parse({ name: "o\u0308".repeat(80) }).success).toBe(true);
  });
  it("turns an empty description into null", () => {
    expect(ok({ description: "  " }).description).toBeNull();
    expect(ok().description).toBeNull();
  });
});

describe("venueProfileSchema", () => {
  it("cleans the phone and limits the business name to 80", () => {
    expect(
      venueProfileSchema.parse({ businessName: " Sahil Sports ", contactPhone: "(00) 555-01-01" }),
    ).toEqual({ businessName: "Sahil Sports", contactPhone: "005550101" });
    const name = (n: number) => ({ businessName: "a".repeat(n), contactPhone: "1234" });
    expect(venueProfileSchema.safeParse(name(80)).success).toBe(true);
    expect(venueProfileSchema.safeParse(name(81)).success).toBe(false);
    expect(venueProfileSchema.safeParse(name(0)).success).toBe(false);
  });
});

describe("listVenuesQuerySchema", () => {
  it("trims the search, and a blank one is no search", () => {
    expect(listVenuesQuerySchema.parse({ q: "  sahil " }).q).toBe("sahil");
    expect(listVenuesQuerySchema.parse({ q: "   " }).q).toBeUndefined();
    expect(listVenuesQuerySchema.parse({}).q).toBeUndefined();
  });
  it("refuses a search over 80 characters, an unknown sport and a cursor over 500", () => {
    const passes = (q: Record<string, string>) => listVenuesQuerySchema.safeParse(q).success;
    expect(passes({ q: "a".repeat(80) })).toBe(true);
    expect(passes({ q: "a".repeat(81) })).toBe(false);
    expect(passes({ q: "a\u0000" })).toBe(false);
    expect(passes({ sport: "chess" })).toBe(false);
    expect(passes({ cursor: "a".repeat(500) })).toBe(true);
    expect(passes({ cursor: "a".repeat(501) })).toBe(false);
  });
});
