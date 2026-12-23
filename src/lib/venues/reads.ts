// src/lib/venues/reads.ts
// Read models for venue pages and GET endpoints (venues spec §5).
import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { SPORT_KEYS } from "@/lib/booking/types";
import { db } from "@/lib/db/client";
import { cities, sports, venueOwnerProfiles, venues, venueSports } from "@/lib/db/schema";
import { VenueError } from "./errors";
import type { City, VenueDetail } from "./types";

export async function listCities(): Promise<City[]> {
  return db
    .select({ key: cities.key, name: cities.name })
    .from(cities)
    .orderBy(asc(cities.displayOrder));
}

export async function getVenue(id: string): Promise<VenueDetail> {
  const [[row], played] = await Promise.all([
    db
      .select({
        id: venues.id,
        name: venues.name,
        city: { key: cities.key, name: cities.name },
        address: venues.address,
        phone: venues.phone,
        description: venues.description,
        priceAmount: venues.priceAmount,
        priceUnit: venues.priceUnit,
        updatedAt: venues.updatedAt,
      })
      .from(venues)
      .innerJoin(cities, eq(cities.id, venues.cityId))
      .where(and(eq(venues.id, id), isNull(venues.deletedAt))),
    db
      .select({ key: sports.key })
      .from(venueSports)
      .innerJoin(sports, eq(sports.id, venueSports.sportId))
      .where(eq(venueSports.venueId, id)),
  ]);
  if (!row) throw new VenueError("NOT_FOUND");
  const { priceAmount, priceUnit, updatedAt, ...venue } = row;
  const keys = new Set(played.map((s) => s.key));
  return {
    ...venue,
    sports: SPORT_KEYS.filter((k) => keys.has(k)),
    price: priceAmount && priceUnit ? { amount: priceAmount, unit: priceUnit } : null,
    updatedAt: updatedAt.toISOString(),
  };
}

export async function getVenueProfile(
  ownerId: string,
): Promise<{ businessName: string; contactPhone: string } | null> {
  const [row] = await db
    .select({
      businessName: venueOwnerProfiles.businessName,
      contactPhone: venueOwnerProfiles.contactPhone,
    })
    .from(venueOwnerProfiles)
    .where(eq(venueOwnerProfiles.profileId, ownerId));
  return row ?? null;
}
