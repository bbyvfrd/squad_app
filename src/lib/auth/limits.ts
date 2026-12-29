import "server-only";
import { createHash } from "node:crypto";
import { eq, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { attemptLimits } from "@/lib/db/schema";
import { AuthError } from "./errors";

// Our own limits, per account or email. Supabase limits by address, and every request of
// the app reaches it from the server's one, so that alone doesn't stop someone who guesses
// one account's code.
const LIMITS = {
  signIn: { max: 10, minutes: 15 }, // passwords tried for one account from one address
  signInAnywhere: { max: 100, minutes: 60 }, // and from all addresses together
  resetEmail: { max: 5, minutes: 60 }, // emails sent to one address
  resetCode: { max: 5, minutes: 60 }, // guesses at a six-digit code
  emailChange: { max: 5, minutes: 60 },
  emailCode: { max: 5, minutes: 60 },
  password: { max: 10, minutes: 15 }, // "enter your password" while signed in
  photo: { max: 30, minutes: 60 }, // each one is decoded and encoded again
  venuePhoto: { max: 120, minutes: 60 }, // the same: 10 venues of 8 photos, and some again
  // Each of these tells someone, on their phone too.
  spotRequest: { max: 5, minutes: 60 }, // by one player for one game: ask, take it back, ask
  game: { max: 20, minutes: 60 }, // games created
  gameEdit: { max: 30, minutes: 60 },
  report: { max: 20, minutes: 24 * 60 },
  // Google's place search has a monthly allowance (lib/places)
  placeSearch: { max: 200, minutes: 60 }, // one for each pause in the typing
  placeDetails: { max: 100, minutes: 60 }, // picking a place, and the address on a game's page
  placeRenewal: { max: 20, minutes: 60 }, // runs of the job, by whoever calls it
} as const;
export type LimitKind = keyof typeof LIMITS;

export const keyOf = (kind: LimitKind, who: string) =>
  `${kind}:${createHash("sha256").update(who.trim().toLowerCase()).digest("hex")}`;

// Counts this try and refuses it when there were too many. Call it BEFORE the thing it
// guards, so that tries sent at the same time are all counted.
export async function takeAttempt(kind: LimitKind, who: string): Promise<void> {
  const { max, minutes } = LIMITS[kind];
  const now = new Date();
  const resetsAt = new Date(now.getTime() + minutes * 60_000);
  await db.delete(attemptLimits).where(lt(attemptLimits.resetsAt, now)); // the old ones
  const [{ tries }] = await db
    .insert(attemptLimits)
    .values({ key: keyOf(kind, who), tries: 1, resetsAt })
    .onConflictDoUpdate({
      target: attemptLimits.key,
      set: { tries: sql`${attemptLimits.tries} + 1` },
    })
    .returning({ tries: attemptLimits.tries });
  if (tries > max) throw new AuthError("RATE_LIMITED", 429);
}

// After a success: the tries before it were the person's own.
export async function forgetAttempts(kind: LimitKind, who: string): Promise<void> {
  await db.delete(attemptLimits).where(eq(attemptLimits.key, keyOf(kind, who)));
}
