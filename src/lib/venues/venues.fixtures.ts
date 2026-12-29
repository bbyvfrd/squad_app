// src/lib/venues/venues.fixtures.ts
// Integration test helpers. Not a test file (no .test suffix) and never imported by app code.
import { eq, inArray } from "drizzle-orm";
import { createUser } from "@/lib/booking/booking.fixtures";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { cities, sports, venues, venueSports } from "@/lib/db/schema";
import { pointColumns } from "@/lib/map/point";
import type { VenueInput } from "./schemas";
import { createVenueProfile } from "./writes";

// A set up venue account.
export async function createOwner(name = "Venue Owner"): Promise<string> {
  const id = await createUser(name);
  await createVenueProfile(id, { businessName: name, contactPhone: "+994005550101" });
  return id;
}

export function venueInput(over: Partial<VenueInput> = {}): VenueInput {
  return {
    name: "Sahil Park",
    sports: ["football"],
    city: "baku",
    address: "12 Shore Street, Sabail",
    phone: "+994005550101",
    amenities: [],
    description: null,
    price: null,
    point: null,
    googlePlace: null,
    ...over,
  };
}

// Straight into the tables, for tests of the reads.
export async function insertVenue(ownerId: string, over: Partial<VenueInput> = {}) {
  const v = venueInput(over);
  const id = newId();
  const [city] = await db.select({ id: cities.id }).from(cities).where(eq(cities.key, v.city));
  const played = await db
    .select({ id: sports.id })
    .from(sports)
    .where(inArray(sports.key, v.sports));
  await db.insert(venues).values({
    id,
    ownerId,
    name: v.name,
    cityId: city.id,
    address: v.address,
    phone: v.phone,
    amenities: v.amenities,
    description: v.description,
    priceAmount: v.price?.amount,
    priceUnit: v.price?.unit,
    ...pointColumns(v.point),
  });
  await db.insert(venueSports).values(played.map((s) => ({ venueId: id, sportId: s.id })));
  return id;
}
