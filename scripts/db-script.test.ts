// scripts/db-script.test.ts
import { describe, expect, it } from "vitest";
import { SPORT_KEYS } from "@/lib/booking/types";
import { venueProfileSchema, venueSchema } from "@/lib/venues/schemas";
import { BUSINESS_MAX, VENUE_CAP } from "@/lib/venues/types";
import { checkTarget, parseArgs, venueProfile } from "./lib/db-script.mjs";
import { DEMO_OWNERS, DEMO_VENUES } from "./lib/demo-venues.mjs";

const REF = "stagingstagingstagin";
const PROD = "productionproduction";
const pooler = (ref: string) =>
  `postgresql://postgres.${ref}:pw@aws-1-eu-central-1.pooler.supabase.com:5432/postgres`;
const direct = (ref: string) => `postgresql://postgres:pw@db.${ref}.supabase.co:5432/postgres`;
const api = (ref: string) => `https://${ref}.supabase.co`;
const LOCAL_DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_API = "http://127.0.0.1:54321";

const check = (target: string | undefined, databaseUrl?: string, supabaseUrl?: string) => () =>
  checkTarget({ target, databaseUrl, supabaseUrl, stagingRef: REF });

describe("checkTarget", () => {
  it("accepts local when both addresses are on this machine", () => {
    expect(check("local", LOCAL_DB, LOCAL_API)).not.toThrow();
    expect(
      check("local", LOCAL_DB.replace("127.0.0.1", "localhost"), "http://localhost:54321"),
    ).not.toThrow();
  });
  it("accepts staging through the pooler and directly", () => {
    expect(check("staging", pooler(REF), api(REF))).not.toThrow();
    expect(check("staging", direct(REF), api(REF))).not.toThrow();
  });
  it.each([
    ["production by name", "production", pooler(PROD), api(PROD)],
    ["production by name, at the staging addresses", "production", pooler(REF), api(REF)],
    ["no target", undefined, LOCAL_DB, LOCAL_API],
    ["production called staging", "staging", pooler(PROD), api(PROD)],
    ["production called staging, directly", "staging", direct(PROD), api(PROD)],
    ["a production database with the staging API", "staging", pooler(PROD), api(REF)],
    ["a staging database with the production API", "staging", pooler(REF), api(PROD)],
    ["a staging database with a local API", "staging", pooler(REF), LOCAL_API],
    ["a local database called staging", "staging", LOCAL_DB, LOCAL_API],
    ["production called local", "local", pooler(PROD), api(PROD)],
    ["a production database with a local API", "local", pooler(PROD), LOCAL_API],
    ["a local database with the production API", "local", LOCAL_DB, api(PROD)],
    ["the staging ref only in the password", "staging", pooler(PROD).replace("pw", REF), api(REF)],
    ["the staging ref on another host", "staging", pooler(REF), `https://${REF}.evil.example`],
    ["a missing database address", "local", undefined, LOCAL_API],
    ["a missing API address", "local", LOCAL_DB, undefined],
    ["an address that is not a URL", "local", "localhost", LOCAL_API],
  ])("refuses %s", (_, target, databaseUrl, supabaseUrl) => {
    expect(check(target, databaseUrl, supabaseUrl)).toThrow();
  });
  it("never repeats an address, which holds the password", () => {
    const secret = pooler(PROD).replace("pw", "hunter2");
    expect(check("staging", secret, api(PROD))).toThrow(/^(?!.*hunter2).*$/);
  });
});

describe("parseArgs", () => {
  it("writes only when told to", () => {
    expect(parseArgs(["--target", "local"])).toMatchObject({ target: "local", yes: false });
    expect(parseArgs(["--target=local", "--yes"])).toMatchObject({ target: "local", yes: true });
  });
  it("refuses a flag it does not know, so a typo is not ignored", () => {
    expect(() => parseArgs(["--traget", "local"])).toThrow();
  });

  const account = { names: ["email", "type"], options: { phone: { type: "string" as const } } };
  it("names the values that have no flag", () => {
    expect(parseArgs(["a@b.az", "venue", "--phone", "1234"], account)).toEqual({
      email: "a@b.az",
      type: "venue",
      phone: "1234",
      yes: false,
    });
  });
  it.each([
    ["one too few", ["a@b.az"]],
    ["one too many", ["a@b.az", "venue", "extra"]],
    ["another script's flag", ["a@b.az", "venue", "--target", "local"]],
  ])("refuses %s", (_, argv) => {
    expect(() => parseArgs(argv, account)).toThrow();
  });
  it("refuses a value the seed script has no use for", () => {
    expect(() => parseArgs(["local", "--yes"])).toThrow();
  });
});

// The script can't import the app's schema, so this keeps the two rules the same.
describe("venueProfile", () => {
  it.each([
    ["Sahil Sports", "+994 (00) 555-01-01"],
    ["  Sahil Sports  ", "1234"],
    ["Go\u0308yc\u0327ay", "+99400 555 01 01"],
    ["x".repeat(BUSINESS_MAX), "123456789012345"],
  ])("stores %j and %j as the app would", (businessName, contactPhone) => {
    expect(venueProfile(businessName, contactPhone)).toEqual(
      venueProfileSchema.parse({ businessName, contactPhone }),
    );
  });
  it.each([
    [undefined, "1234"],
    ["  ", "1234"],
    ["x".repeat(BUSINESS_MAX + 1), "1234"],
    ["Sahil Sports", undefined],
    ["Sahil Sports", "123"],
    ["Sahil Sports", "1234567890123456"],
    ["Sahil Sports", "call me"],
  ])("refuses %j and %j, as the app would", (businessName, contactPhone) => {
    expect(venueProfileSchema.safeParse({ businessName, contactPhone }).success).toBe(false);
    expect(() => venueProfile(businessName, contactPhone)).toThrow(/--business-name|--phone/);
  });
});

describe("demo venues", () => {
  it("are 12, with ids of their own", () => {
    expect(DEMO_VENUES).toHaveLength(12);
    expect(new Set(DEMO_VENUES.map((v) => v.id)).size).toBe(12);
  });
  it("leave every owner room under the cap, and belong to a known owner", () => {
    const owners = DEMO_OWNERS.map((o) => o.email);
    for (const v of DEMO_VENUES) expect(owners).toContain(v.owner);
    for (const email of owners) {
      const owned = DEMO_VENUES.filter((v) => v.owner === email).length;
      expect(owned).toBeGreaterThan(0);
      expect(owned).toBeLessThanOrEqual(VENUE_CAP);
    }
  });
  it("cover every sport", () => {
    expect(new Set(DEMO_VENUES.flatMap((v) => v.sports))).toEqual(new Set(SPORT_KEYS));
  });
  it("use only numbers that nobody can own", () => {
    const phones = [...DEMO_VENUES.map((v) => v.phone), ...DEMO_OWNERS.map((o) => o.contactPhone)];
    for (const phone of phones) expect(phone).toMatch(/^\+99400555\d{4}$/);
  });
  it.each(DEMO_VENUES.map((v) => [v.name, v] as const))(
    "%s is a listing the app would accept, stored as written",
    (_, { id: _id, owner: _owner, ...listing }) => {
      expect(venueSchema.parse(listing)).toEqual({ ...listing, googlePlace: null });
    },
  );
});
