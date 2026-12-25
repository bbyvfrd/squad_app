// src/lib/places/renew.ts
// Google lets us keep a spot it gave us for 30 days (place search spec, P3). Asks for the ones
// still needed again before that, and drops the rest in time. A person's own spot stays.
import "server-only";
import { and, eq, gt, isNotNull, isNull, lt, or } from "drizzle-orm";
import { isAuthError } from "@/lib/auth/errors";
import { takeAttempt } from "@/lib/auth/limits";
import { db } from "@/lib/db/client";
import { games, venues } from "@/lib/db/schema";
import { spotColumns } from "./columns";
import { isPlaceError } from "./errors";
import { details } from "./google";
import { hasPlaceSearch } from "./places";

const DAY = 86_400_000;
const RENEW_AFTER = 25 * DAY; // which leaves five days for Google to answer
const KEEP = 30 * DAY;
const PER_RUN = 20;

type Table = typeof venues | typeof games;
const KINDS = [
  { of: venues, needed: () => isNull(venues.deletedAt) },
  {
    of: games,
    needed: (now: Date) =>
      and(isNull(games.deletedAt), eq(games.status, "open"), gt(games.startsAt, now)),
  },
] as const;

// The job behind POST /api/jobs/places. Safe to run at any time, twice, or at once.
export async function renewSpots(now: Date = new Date()): Promise<void> {
  if (hasPlaceSearch()) await renewDue(now);
  const tooOld = new Date(now.getTime() - KEEP);
  for (const { of } of KINDS) {
    await db
      .update(of)
      .set({ lat: null, lng: null, googleSpotAt: null })
      .where(lt(of.googleSpotAt, tooOld));
  }
}

async function renewDue(now: Date) {
  const old = new Date(now.getTime() - RENEW_AFTER);
  // getting old, or dropped already
  const due = (of: Table) =>
    and(isNotNull(of.googlePlaceId), or(lt(of.googleSpotAt, old), isNull(of.lat)));

  const ids = new Set<string>();
  for (const { of, needed } of KINDS) {
    const rows = await db
      .selectDistinct({ id: of.googlePlaceId })
      .from(of)
      .where(and(due(of), needed(now)))
      .limit(PER_RUN);
    rows.forEach((r) => ids.add(r.id!));
  }
  if (ids.size === 0) return;
  try {
    await takeAttempt("placeRenewal", "all"); // anyone can start the job
    for (const id of [...ids].slice(0, PER_RUN)) {
      const spot = spotColumns(await current(id), now);
      for (const { of } of KINDS) {
        await db
          .update(of)
          .set(spot)
          .where(and(eq(of.googlePlaceId, id), due(of)));
      }
    }
  } catch (err) {
    // Google doesn't answer now, or it was asked enough: a later run goes on from here
    if (!isPlaceError(err) && !isAuthError(err)) throw err;
  }
}

// A place that Google has no more takes its spot with it: we may not keep that one either.
async function current(id: string) {
  try {
    const place = await details(id);
    return { point: place.point, googlePlace: { id: place.id, ownSpot: false } };
  } catch (err) {
    if (isPlaceError(err) && err.code === "NOT_FOUND") return { point: null, googlePlace: null };
    throw err;
  }
}
