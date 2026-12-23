// src/lib/venues/reads.ts
// Read models for venue pages and GET endpoints (venues spec §5).
import "server-only";
import { and, asc, eq, inArray, isNull, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { requireAccountType } from "@/lib/auth/account";
import { PAGE_SIZE, SPORT_KEYS, type Page, type SportKey } from "@/lib/booking/types";
import { db } from "@/lib/db/client";
import { cities, sports, venueOwnerProfiles, venues, venueSports } from "@/lib/db/schema";
import { decodeVenueCursor, encodeVenueCursor } from "./cursor";
import { VenueError } from "./errors";
import { FOLD_FROM, FOLD_TO, likePattern } from "./search";
import type { City, Price, PriceUnit, VenueDetail, VenueSummary } from "./types";

const live = isNull(venues.deletedAt);

const summaryColumns = {
  id: venues.id,
  name: venues.name,
  city: { key: cities.key, name: cities.name },
  address: venues.address,
  priceAmount: venues.priceAmount,
  priceUnit: venues.priceUnit,
};

const toPrice = (amount: number | null, unit: PriceUnit | null): Price | null =>
  amount && unit ? { amount, unit } : null;

const inAppOrder = (keys: string[]): SportKey[] => SPORT_KEYS.filter((k) => keys.includes(k));

export async function listCities(): Promise<City[]> {
  return db
    .select({ key: cities.key, name: cities.name })
    .from(cities)
    .orderBy(asc(cities.displayOrder));
}

export async function hasLiveVenues(): Promise<boolean> {
  const rows = await db.select({ id: venues.id }).from(venues).where(live).limit(1);
  return rows.length > 0;
}

// Folds a column the way foldSearch folds the text it is compared with.
const folded = (column: AnyColumn) =>
  sql`lower(translate(${column}, ${FOLD_FROM}::text, ${FOLD_TO}::text))`;

// A to Z in Azerbaijani order. The index venues_live_name_idx uses the same collation.
const byName = sql`${venues.name} collate "az-x-icu"`;

export async function listVenues(q: {
  sport?: SportKey;
  city?: string; // a city key
  q?: string;
  cursor?: string;
  limit?: number;
}): Promise<Page<VenueSummary>> {
  const limit = q.limit ?? PAGE_SIZE;
  const conds: (SQL | undefined)[] = [live];
  if (q.city) conds.push(eq(cities.key, q.city));
  if (q.sport) {
    conds.push(
      inArray(
        venues.id,
        db
          .select({ id: venueSports.venueId })
          .from(venueSports)
          .innerJoin(sports, eq(sports.id, venueSports.sportId))
          .where(eq(sports.key, q.sport)),
      ),
    );
  }
  if (q.q) {
    const pattern = likePattern(q.q);
    conds.push(
      or(
        sql`${folded(venues.name)} like ${pattern}`,
        sql`${folded(venues.address)} like ${pattern}`,
      ),
    );
  }
  if (q.cursor) {
    const c = decodeVenueCursor(q.cursor);
    if (!c) throw new VenueError("INVALID_INPUT");
    conds.push(
      sql`(${byName}, ${venues.id}) > (${c.name}::text collate "az-x-icu", ${c.id}::uuid)`,
    );
  }
  const rows = await db
    .select(summaryColumns)
    .from(venues)
    .innerJoin(cities, eq(cities.id, venues.cityId))
    .where(and(...conds))
    .orderBy(asc(byName), asc(venues.id))
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    items: await withSports(page),
    nextCursor: rows.length > limit && last ? encodeVenueCursor(last) : null,
  };
}

type SummaryRow = Omit<VenueSummary, "sports" | "price"> & {
  priceAmount: number | null;
  priceUnit: PriceUnit | null;
};

async function withSports(rows: SummaryRow[]): Promise<VenueSummary[]> {
  if (rows.length === 0) return [];
  const played = await db
    .select({ venueId: venueSports.venueId, key: sports.key })
    .from(venueSports)
    .innerJoin(sports, eq(sports.id, venueSports.sportId))
    .where(
      inArray(
        venueSports.venueId,
        rows.map((r) => r.id),
      ),
    );
  return rows.map(({ priceAmount, priceUnit, ...venue }) => ({
    ...venue,
    sports: inAppOrder(played.filter((s) => s.venueId === venue.id).map((s) => s.key)),
    price: toPrice(priceAmount, priceUnit),
  }));
}

export async function getVenue(id: string): Promise<VenueDetail> {
  return readVenue(id);
}

// The owner's own listing. Someone else's is NOT_FOUND, like one that does not exist.
export async function getMyVenue(ownerId: string, id: string): Promise<VenueDetail> {
  return readVenue(id, eq(venues.ownerId, ownerId));
}

// No paging: an owner has at most VENUE_CAP.
export async function listMyVenues(ownerId: string): Promise<VenueSummary[]> {
  await requireAccountType(ownerId, "venue");
  const rows = await db
    .select(summaryColumns)
    .from(venues)
    .innerJoin(cities, eq(cities.id, venues.cityId))
    .where(and(eq(venues.ownerId, ownerId), live))
    .orderBy(asc(byName), asc(venues.id));
  return withSports(rows);
}

async function readVenue(id: string, owned?: SQL): Promise<VenueDetail> {
  const [[row], played] = await Promise.all([
    db
      .select({
        ...summaryColumns,
        phone: venues.phone,
        description: venues.description,
        updatedAt: venues.updatedAt,
      })
      .from(venues)
      .innerJoin(cities, eq(cities.id, venues.cityId))
      .where(and(eq(venues.id, id), live, owned)),
    db
      .select({ key: sports.key })
      .from(venueSports)
      .innerJoin(sports, eq(sports.id, venueSports.sportId))
      .where(eq(venueSports.venueId, id)),
  ]);
  if (!row) throw new VenueError("NOT_FOUND");
  const { priceAmount, priceUnit, updatedAt, ...venue } = row;
  return {
    ...venue,
    sports: inAppOrder(played.map((s) => s.key)),
    price: toPrice(priceAmount, priceUnit),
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
