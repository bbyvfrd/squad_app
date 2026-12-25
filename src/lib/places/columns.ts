// src/lib/places/columns.ts
// An exact spot and the place on Google Maps it belongs to, as the columns of a venue or a game.
import { sql } from "drizzle-orm";
import type { games, venues } from "@/lib/db/schema";
import { pointColumns, type Point } from "@/lib/map/point";
import type { GooglePlace } from "./types";

type Spot = { point: Point | null; googlePlace: GooglePlace | null };

// Whose spot it is decides how long we may keep it: see googleColumns in the schema.
export function spotColumns({ point, googlePlace }: Spot, now: Date) {
  const googles = !!point && !!googlePlace && !googlePlace.ownSpot;
  return {
    ...pointColumns(point),
    googlePlaceId: googlePlace?.id ?? null,
    googleSpotAt: googles ? now : null,
  };
}

// The same for a row that is there already. Saving Google's spot again unchanged doesn't make
// it newer, or the 30 days would never end.
export function changedSpotColumns(of: typeof venues | typeof games, spot: Spot, now: Date) {
  const is = spotColumns(spot, now);
  if (!is.googleSpotAt) return is;
  const at = sql`${now.toISOString()}::timestamptz`;
  return {
    ...is,
    googleSpotAt: sql`case when ${of.googlePlaceId} = ${is.googlePlaceId}
      and ${of.lat} = ${is.lat} and ${of.lng} = ${is.lng}
      then coalesce(${of.googleSpotAt}, ${at}) else ${at} end`,
  };
}

export const toGooglePlace = (row: {
  googlePlaceId: string | null;
  googleSpotAt: Date | null;
  lat: number | null;
}): GooglePlace | null =>
  row.googlePlaceId === null
    ? null
    : // without a spot, Google's is on its way (renew.ts)
      { id: row.googlePlaceId, ownSpot: row.lat !== null && row.googleSpotAt === null };
