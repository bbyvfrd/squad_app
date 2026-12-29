// src/lib/venues/reads.ts
// Read models for venue pages and GET endpoints (venues spec §5).
import "server-only";
import { and, asc, count, eq, inArray, isNotNull, isNull, lte, sql, type SQL } from "drizzle-orm";
import { requireAccountType } from "@/lib/auth/account";
import { venuesWithOpenGames } from "@/lib/booking/reads";
import { MAP_MAX, PAGE_SIZE, SPORT_KEYS, type Page, type SportKey } from "@/lib/booking/types";
import { db } from "@/lib/db/client";
import { cities, sports, venueOwnerProfiles, venues, venueSports } from "@/lib/db/schema";
import { toPoint } from "@/lib/map/point";
import { toGooglePlace } from "@/lib/places/columns";
import { hasText } from "@/lib/search/sql";
import {
  decodePriceCursor,
  decodeVenueCursor,
  encodePriceCursor,
  encodeVenueCursor,
} from "./cursor";
import { VenueError } from "./errors";
import { photoUrls } from "./photo-urls";
import type { VenueFilters } from "./schemas";
import { AMENITY_KEYS, PRICE_UNITS } from "./types";
import type { CityOnMap, Price, PriceUnit, VenueDetail, VenueOrder, VenueSummary } from "./types";

const live = isNull(venues.deletedAt);

const summaryColumns = {
  id: venues.id,
  name: venues.name,
  city: { key: cities.key, name: cities.name },
  address: venues.address,
  priceAmount: venues.priceAmount,
  priceUnit: venues.priceUnit,
  photoIds: venues.photoIds,
  lat: venues.lat,
  lng: venues.lng,
};

const toPrice = (amount: number | null, unit: PriceUnit | null): Price | null =>
  amount && unit ? { amount, unit } : null;

const inAppOrder = (keys: string[]): SportKey[] => SPORT_KEYS.filter((k) => keys.includes(k));

export async function listCities(): Promise<CityOnMap[]> {
  const rows = await db
    .select({ key: cities.key, name: cities.name, lat: cities.lat, lng: cities.lng })
    .from(cities)
    .orderBy(asc(cities.displayOrder));
  return rows.map(({ lat, lng, ...city }) => ({ ...city, center: toPoint({ lat, lng }) }));
}

export async function hasLiveVenues(): Promise<boolean> {
  const rows = await db.select({ id: venues.id }).from(venues).where(live).limit(1);
  return rows.length > 0;
}

// A to Z in Azerbaijani order. The index venues_live_name_idx uses the same collation.
const byName = sql`${venues.name} collate "az-x-icu"`;

// A unit's place in PRICE_UNITS, and the place after them for a venue without a price.
const unitRanks = sql.join(
  PRICE_UNITS.map((unit, i) => sql`when ${unit} then ${i}::int`),
  sql` `,
);
const NO_UNIT = PRICE_UNITS.length;

// Each order: what it sorts by, and the place in it that a cursor marks. A row comparison
// needs every part to go up and none to be null.
const ORDERS = {
  name: {
    by: [byName, sql`${venues.id}`],
    after(cursor: string) {
      const c = decodeVenueCursor(cursor);
      return c && [sql`${c.name}::text collate "az-x-icu"`, sql`${c.id}::uuid`];
    },
    cursor: (last: SummaryRow) => encodeVenueCursor(last),
  },
  // Hourly, then per visit, then without a price. Equal prices go A to Z.
  price: {
    by: [
      sql`case ${venues.priceUnit} ${unitRanks} else ${NO_UNIT}::int end`,
      sql`coalesce(${venues.priceAmount}, 0)`,
      byName,
      sql`${venues.id}`,
    ],
    after(cursor: string) {
      const c = decodePriceCursor(cursor);
      return (
        c && [
          sql`${c.price ? PRICE_UNITS.indexOf(c.price.unit) : NO_UNIT}::int`,
          sql`${c.price?.amount ?? 0}::int`,
          sql`${c.name}::text collate "az-x-icu"`,
          sql`${c.id}::uuid`,
        ]
      );
    },
    cursor: (last: SummaryRow) =>
      encodePriceCursor({ ...last, price: toPrice(last.priceAmount, last.priceUnit) }),
  },
};

// The live venues, narrowed by the filters that are on. The list and the count share it, so
// they can't disagree. Needs cities joined.
function liveVenues(q: VenueFilters, now: Date): (SQL | undefined)[] {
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
  if (q.q) conds.push(hasText(q.q, venues.name, venues.address));
  // A price in one unit is never compared with one in the other. Without a maximum the unit
  // alone decides, so a venue with no price is left out either way.
  if (q.unit) {
    conds.push(eq(venues.priceUnit, q.unit));
    if (q.maxPrice) conds.push(lte(venues.priceAmount, q.maxPrice));
  }
  if (q.games) conds.push(inArray(venues.id, venuesWithOpenGames(q.sport, now)));
  return conds;
}

export async function listVenues(
  q: VenueFilters & { sort?: VenueOrder; cursor?: string; limit?: number },
  now: Date = new Date(),
): Promise<Page<VenueSummary>> {
  const limit = q.limit ?? PAGE_SIZE;
  const order = ORDERS[q.sort ?? "name"];
  const conds = liveVenues(q, now);
  if (q.cursor) {
    const after = order.after(q.cursor);
    if (!after) throw new VenueError("INVALID_INPUT");
    conds.push(sql`(${sql.join(order.by, sql`, `)}) > (${sql.join(after, sql`, `)})`);
  }
  const rows = await db
    .select(summaryColumns)
    .from(venues)
    .innerJoin(cities, eq(cities.id, venues.cityId))
    .where(and(...conds))
    .orderBy(...order.by)
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    items: await withSports(page),
    nextCursor: rows.length > limit && last ? order.cursor(last) : null,
  };
}

// Every venue the filters leave that has a spot, for the map (maps spec). A to Z, and cut at
// MAP_MAX.
export async function listVenuesOnMap(
  q: VenueFilters,
  now: Date = new Date(),
): Promise<VenueSummary[]> {
  const rows = await db
    .select(summaryColumns)
    .from(venues)
    .innerJoin(cities, eq(cities.id, venues.cityId))
    .where(and(isNotNull(venues.lat), ...liveVenues(q, now)))
    .orderBy(...ORDERS.name.by)
    .limit(MAP_MAX);
  return withSports(rows);
}

export async function countVenues(q: VenueFilters, now: Date = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(venues)
    .innerJoin(cities, eq(cities.id, venues.cityId))
    .where(and(...liveVenues(q, now)));
  return row?.n ?? 0;
}

type SummaryRow = Omit<VenueSummary, "sports" | "price" | "photos" | "point"> & {
  lat: number | null;
  lng: number | null;
  priceAmount: number | null;
  priceUnit: PriceUnit | null;
  photoIds: string[];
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
  return rows.map(({ priceAmount, priceUnit, photoIds, lat, lng, ...venue }) => ({
    ...venue,
    sports: inAppOrder(played.filter((s) => s.venueId === venue.id).map((s) => s.key)),
    price: toPrice(priceAmount, priceUnit),
    photos: photoIds.map((photoId) => photoUrls(venue.id, photoId)),
    point: toPoint({ lat, lng }),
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
        amenities: venues.amenities,
        description: venues.description,
        googlePlaceId: venues.googlePlaceId,
        googleSpotAt: venues.googleSpotAt,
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
  const { priceAmount, priceUnit, photoIds, lat, lng, updatedAt, ...rest } = row;
  const { googlePlaceId, googleSpotAt, amenities, ...venue } = rest;
  return {
    ...venue,
    amenities: AMENITY_KEYS.filter((k) => amenities.includes(k)),
    sports: inAppOrder(played.map((s) => s.key)),
    price: toPrice(priceAmount, priceUnit),
    photos: photoIds.map((photoId) => photoUrls(venue.id, photoId)),
    point: toPoint({ lat, lng }),
    googlePlace: toGooglePlace({ googlePlaceId, googleSpotAt, lat }),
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
