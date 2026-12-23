// src/lib/db/venues-schema.integration.test.ts
// What migrations 0008 and 0009 promise, checked against the real database.
import { afterAll, describe, expect, it } from "vitest";
import { createUser } from "@/lib/booking/booking.fixtures";
import { client } from "./client";
import { newId } from "./id";

afterAll(async () => {
  await client.end();
});

type VenueRow = {
  address: string | null;
  city_id: number | null;
  phone: string | null;
  price_amount: number | null;
  price_unit: string | null;
};

async function insertVenue(over: Partial<VenueRow> = {}): Promise<void> {
  const ownerId = await createUser("Schema Owner");
  const [city] = await client<{ id: number }[]>`select id from cities where key = 'baku'`;
  const row = {
    id: newId(),
    owner_id: ownerId,
    name: "Schema Venue",
    address: "1 Test Street",
    city_id: city.id,
    phone: "+994005550199",
    price_amount: null,
    price_unit: null,
    // removed from the start, so it never shows up in a list
    deleted_at: new Date().toISOString(),
    ...over,
  };
  await client`insert into venues ${client(row)}`;
}

describe("account type", () => {
  it("a new profile has no account type", async () => {
    const id = await createUser("Undecided User");
    const [row] = await client`select account_type from profiles where id = ${id}`;
    expect(row.account_type).toBeNull();
  });

  it("browser roles cannot write account_type", async () => {
    const [row] = await client`
      select has_column_privilege('authenticated', 'public.profiles', 'account_type', 'UPDATE') as signed_in,
             has_column_privilege('anon', 'public.profiles', 'account_type', 'UPDATE') as signed_out
    `;
    expect(row).toEqual({ signed_in: false, signed_out: false });
  });
});

describe("venue columns", () => {
  it.each([
    { price_amount: 50, price_unit: null },
    { price_amount: null, price_unit: "hour" },
    { price_amount: 0, price_unit: "hour" },
    { price_amount: 10_001, price_unit: "hour" },
  ])("refuses the price %o", async (price) => {
    await expect(insertVenue(price)).rejects.toThrow(/venues_price_check/);
  });

  it.each([
    { price_amount: null, price_unit: null },
    { price_amount: 1, price_unit: "visit" },
    { price_amount: 10_000, price_unit: "hour" },
  ])("accepts the price %o", async (price) => {
    await expect(insertVenue(price)).resolves.toBeUndefined();
  });

  it.each(["city_id", "address", "phone"] as const)("needs %s", async (column) => {
    await expect(insertVenue({ [column]: null })).rejects.toThrow(/null value/);
  });
});
