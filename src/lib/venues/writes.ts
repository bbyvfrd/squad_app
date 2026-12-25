// src/lib/venues/writes.ts
// Venue writes (venues spec §3, §5). `profileId` and `ownerId` MUST come from the
// verified session.
import "server-only";
import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { claimAccountType } from "@/lib/auth/account";
import { AuthError } from "@/lib/auth/errors";
import type { Tx } from "@/lib/booking/facts";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { sports, venueOwnerProfiles, venues, venueSports } from "@/lib/db/schema";
import { changedSpotColumns, spotColumns } from "@/lib/places/columns";
import { findCityId } from "./cities";
import { VenueError } from "./errors";
import { discardPhoto } from "./photo-files";
import type { VenueInput, VenueProfileInput } from "./schemas";
import { VENUE_CAP } from "./types";

// Venue setup: the account becomes a venue and gets its business details, or neither.
// Throws WRONG_ACCOUNT_TYPE for a player. A repeat keeps the first details, `existing`.
export async function createVenueProfile(
  profileId: string,
  input: VenueProfileInput,
): Promise<{ existing: boolean }> {
  return db.transaction(async (tx) => {
    await claimAccountType(tx, profileId, "venue");
    const inserted = await tx
      .insert(venueOwnerProfiles)
      .values({ profileId, ...input })
      .onConflictDoNothing()
      .returning({ id: venueOwnerProfiles.profileId });
    return { existing: inserted.length === 0 };
  });
}

const ownedLive = (ownerId: string, id: string) =>
  and(eq(venues.id, id), eq(venues.ownerId, ownerId), isNull(venues.deletedAt));

// The input as columns, all but the spot's. The city key is looked up here: an unknown one is
// bad input.
async function columns(tx: Tx, input: VenueInput) {
  const cityId = await findCityId(tx, input.city);
  if (cityId === null) throw new VenueError("INVALID_INPUT");
  return {
    name: input.name,
    cityId,
    address: input.address,
    phone: input.phone,
    description: input.description,
    priceAmount: input.price?.amount ?? null,
    priceUnit: input.price?.unit ?? null,
  };
}

async function addSports(tx: Tx, venueId: string, keys: VenueInput["sports"]) {
  const played = await tx.select({ id: sports.id }).from(sports).where(inArray(sports.key, keys));
  if (played.length !== keys.length) throw new VenueError("INVALID_INPUT");
  await tx.insert(venueSports).values(played.map((s) => ({ venueId, sportId: s.id })));
}

// `idempotencyKey` (a UUID the caller keeps across retries) becomes the venue's primary
// key, as in createGame. Locking the owner's profile row makes that owner's creates take
// turns, so two tabs can't both add the last listing.
export async function createVenue(
  ownerId: string,
  input: VenueInput,
  idempotencyKey?: string,
): Promise<{ id: string; existing: boolean }> {
  const id = idempotencyKey?.toLowerCase() ?? newId(); // Postgres returns ids in lower case
  return db.transaction(async (tx) => {
    const [owner] = await tx
      .select({ id: venueOwnerProfiles.profileId })
      .from(venueOwnerProfiles)
      .where(eq(venueOwnerProfiles.profileId, ownerId))
      .for("update");
    if (!owner) throw new AuthError("WRONG_ACCOUNT_TYPE", 403);

    // Before the count: a retry of the last listing is not over the cap.
    const [made] = await tx
      .select({ ownerId: venues.ownerId })
      .from(venues)
      .where(eq(venues.id, id));
    if (made?.ownerId === ownerId) return { id, existing: true };
    if (made) throw new VenueError("INVALID_INPUT"); // someone else's key

    const [live] = await tx
      .select({ total: count() })
      .from(venues)
      .where(and(eq(venues.ownerId, ownerId), isNull(venues.deletedAt)));
    if (live.total >= VENUE_CAP) throw new VenueError("VENUE_LIMIT");

    const inserted = await tx
      .insert(venues)
      .values({ id, ownerId, ...(await columns(tx, input)), ...spotColumns(input, new Date()) })
      .onConflictDoNothing({ target: venues.id })
      .returning({ id: venues.id });
    // Another owner used the same key at the same moment. Ours can't: we hold the lock.
    if (inserted.length === 0) throw new VenueError("INVALID_INPUT");
    await addSports(tx, id, input.sports);
    return { id, existing: false };
  });
}

// Replaces the whole listing. The update locks the row, so two edits take turns.
export async function updateVenue(ownerId: string, id: string, input: VenueInput): Promise<void> {
  const now = new Date();
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(venues)
      .set({
        ...(await columns(tx, input)),
        ...changedSpotColumns(venues, input, now),
        updatedAt: now,
      })
      .where(ownedLive(ownerId, id))
      .returning({ id: venues.id });
    if (updated.length === 0) throw new VenueError("NOT_FOUND");
    await tx.delete(venueSports).where(eq(venueSports.venueId, id));
    await addSports(tx, id, input.sports);
  });
}

// The row stays: games planned there still point to it, and keep their saved place. Its photo
// goes.
export async function removeVenue(ownerId: string, id: string): Promise<void> {
  const now = new Date();
  const photoId = await db.transaction(async (tx) => {
    const [had] = await tx
      .select({ photoId: venues.photoId })
      .from(venues)
      .where(ownedLive(ownerId, id))
      .for("update");
    if (!had) throw new VenueError("NOT_FOUND");
    await tx
      .update(venues)
      .set({ deletedAt: now, updatedAt: now, photoId: null })
      .where(eq(venues.id, id));
    return had.photoId;
  });
  if (photoId) await discardPhoto(id, photoId);
}
