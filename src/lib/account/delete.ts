// src/lib/account/delete.ts
// Deleting one's own account (account safety spec). `user` MUST come from the verified
// session.
import "server-only";
import { and, eq, gt, inArray, isNull, ne, or } from "drizzle-orm";
import { getAccountAdmin } from "@/lib/auth";
import type { AuthUser } from "@/lib/auth/types";
import { isBookingError } from "@/lib/booking/errors";
import { cancelGame } from "@/lib/booking/games";
import { actOnParticipation } from "@/lib/booking/participations";
import { db } from "@/lib/db/client";
import {
  blocks,
  clientProfiles,
  gameChatReads,
  gameMessages,
  games,
  notifications,
  participations,
  profiles,
  pushSubscriptions,
  venueOwnerProfiles,
  venues,
} from "@/lib/db/schema";
import { discardPhoto } from "@/lib/profile/photo-files";
import { lockPhoto } from "@/lib/profile/photos";
import { isVenueError } from "@/lib/venues/errors";
import { removeVenue } from "@/lib/venues/writes";
import { withPassword } from "./changes";
import { DELETED_NAME } from "./types";

export async function deleteAccount(user: AuthUser, password: string): Promise<void> {
  const admin = getAccountAdmin(); // first: without it nothing below may start
  await withPassword(user, password, async () => {
    await leaveEverything(user.id);
    const photo = await db.transaction(async (tx) => {
      const had = await lockPhoto(tx, user.id);
      await forget(tx, user.id);
      // Last, and inside: if it fails, the name and the rest are still there and the person
      // can try again. Supabase only writes to its own table here, which nothing above locks.
      await admin.closeAccount(user.id);
      return had;
    });
    if (photo) await discardPhoto(user.id, photo);
  });
}

// Through the same functions as a tap on the screen, one by one, so that whatever follows a
// cancelled game or a freed spot follows here too. Each is safe to repeat: after a failure
// halfway, the next try does the rest.
async function leaveEverything(id: string): Promise<void> {
  const now = new Date();
  const upcoming = and(gt(games.startsAt, now), eq(games.status, "open"), isNull(games.deletedAt));

  const hosted = await db
    .select({ id: games.id })
    .from(games)
    .where(and(eq(games.organizerId, id), upcoming));
  for (const game of hosted) await cancelGame(id, game.id).catch(alreadyOver);

  const spots = await db
    .select({ id: participations.id })
    .from(participations)
    .innerJoin(games, eq(games.id, participations.gameId))
    .where(
      and(
        eq(participations.playerId, id),
        inArray(participations.status, ["requested", "approved"]),
        ne(games.organizerId, id),
        upcoming,
      ),
    );
  for (const spot of spots) await actOnParticipation(id, spot.id, "cancel").catch(alreadyOver);

  const listings = await db
    .select({ id: venues.id })
    .from(venues)
    .where(and(eq(venues.ownerId, id), isNull(venues.deletedAt)));
  for (const venue of listings) await removeVenue(id, venue.id).catch(alreadyOver);
}

// It was cancelled, removed or started since the list was read: nothing left to do.
function alreadyOver(err: unknown): void {
  if (!isBookingError(err) && !isVenueError(err)) throw err;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// What says who it was. Games that were played stay, for the other players' history, and so
// do reports, which would otherwise be easy to get rid of.
async function forget(tx: Tx, id: string): Promise<void> {
  const now = new Date();
  await tx
    .update(profiles)
    .set({
      fullName: DELETED_NAME,
      displayName: null,
      avatarUrl: null,
      avatar: null,
      photoId: null,
      cityId: null,
      deletedAt: now,
      updatedAt: now,
    })
    .where(eq(profiles.id, id));
  await tx.delete(clientProfiles).where(eq(clientProfiles.profileId, id)); // levels and sports too
  await tx.delete(venueOwnerProfiles).where(eq(venueOwnerProfiles.profileId, id));
  await tx.delete(blocks).where(or(eq(blocks.blockerId, id), eq(blocks.blockedId, id)));
  await tx.delete(notifications).where(eq(notifications.profileId, id));
  await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.profileId, id));
  await tx.delete(gameMessages).where(eq(gameMessages.authorId, id));
  await tx.delete(gameChatReads).where(eq(gameChatReads.profileId, id));
  // free text and phone numbers they wrote
  await tx.update(participations).set({ note: null }).where(eq(participations.playerId, id));
  await tx.update(games).set({ notes: null }).where(eq(games.organizerId, id));
  await tx.update(venues).set({ phone: "", description: null }).where(eq(venues.ownerId, id));
}
