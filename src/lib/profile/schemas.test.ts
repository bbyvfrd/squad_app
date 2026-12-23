// src/lib/profile/schemas.test.ts
import { describe, expect, it } from "vitest";
import { profileChangeSchema } from "./schemas";

const parse = (body: unknown) => profileChangeSchema.safeParse(body);

describe("profileChangeSchema", () => {
  it("takes a name, a city or both, and says which were sent", () => {
    expect(parse({ name: "  Leyla  " }).data).toEqual({ name: "Leyla" });
    expect(parse({ city: "ganja" }).data).toEqual({ city: "ganja" });
    expect(parse({ name: "Leyla", city: "ganja" }).data).toEqual({ name: "Leyla", city: "ganja" });
  });
  it("reads an empty city as no city", () => {
    expect(parse({ city: "" }).data).toEqual({ city: null });
    expect(parse({ city: null }).data).toEqual({ city: null });
  });
  it.each([
    ["nothing", {}],
    ["nothing it knows", { email: "new@example.com" }],
    ["no object", null],
    ["an empty name", { name: "" }],
    ["a name of spaces", { name: "   " }],
    ["no name", { name: null }],
    ["a name Postgres can't store", { name: "Ley\u0000la" }],
    ["a bad name with a good city", { name: " ", city: "ganja" }],
    ["a city that isn't text", { city: 1 }],
    ["a city Postgres can't compare", { city: "gan\u0000ja" }],
  ])("refuses %s", (_, body) => {
    expect(parse(body).success).toBe(false);
  });
});
