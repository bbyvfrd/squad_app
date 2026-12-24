import "server-only";
import { and, eq, isNull, notExists } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { clientProfiles, profiles } from "@/lib/db/schema";
import { AuthError } from "./errors";
import type { AccountType } from "./types";

// An account is a player or a venue, never both (venues spec §3). profiles.account_type
// is the one source of truth, null while undecided. Only claimAccountType sets it.

type Queryable = Pick<typeof db, "select" | "update">; // db, or a transaction

async function readType(q: Queryable, profileId: string): Promise<AccountType | null> {
  const [row] = await q
    .select({ type: profiles.accountType, deletedAt: profiles.deletedAt })
    .from(profiles)
    .where(eq(profiles.id, profileId));
  // Tokens are verified without asking anyone, so one of a deleted account still passes for
  // up to an hour. This is where it stops: before every write of a player or an owner, and
  // before every page.
  if (row?.deletedAt) throw new AuthError("UNAUTHORIZED", 401);
  return row?.type ?? null;
}

export async function getAccountType(profileId: string): Promise<AccountType | null> {
  return readType(db, profileId);
}

export async function requireAccountType(profileId: string, type: AccountType): Promise<void> {
  if ((await getAccountType(profileId)) !== type) throw new AuthError("WRONG_ACCOUNT_TYPE", 403);
}

// Settles an undecided account, or confirms it already has this type. The update is
// conditional, so of two claims at once one waits, finds the type taken and is refused.
export async function claimAccountType(
  q: Queryable,
  profileId: string,
  type: AccountType,
): Promise<void> {
  if ((await readType(q, profileId)) === type) return;
  const claimed = await q
    .update(profiles)
    .set({ accountType: type })
    .where(
      and(
        eq(profiles.id, profileId),
        isNull(profiles.accountType),
        // An account made while the release before this one was still running can have
        // games and no type yet. It is a player.
        type === "venue"
          ? notExists(
              db
                .select({ id: clientProfiles.profileId })
                .from(clientProfiles)
                .where(eq(clientProfiles.profileId, profileId)),
            )
          : undefined,
      ),
    )
    .returning({ id: profiles.id });
  if (claimed.length > 0) return;
  if ((await readType(q, profileId)) !== type) throw new AuthError("WRONG_ACCOUNT_TYPE", 403);
}
