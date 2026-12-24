// src/lib/safety/blocked.ts
// Whether two people are kept apart. Blocking is one person's act and works both ways, so
// every question here is asked in both directions. The queries only, so that lib/booking can
// use them; the writes are in writes.ts.
import "server-only";
import { and, eq, notExists, or, type SQL, type SQLWrapper } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { blocks } from "@/lib/db/schema";

const between = (a: string, b: string | SQLWrapper): SQL =>
  or(
    and(eq(blocks.blockerId, a), eq(blocks.blockedId, b)),
    and(eq(blocks.blockerId, b), eq(blocks.blockedId, a)),
  )!;

export async function isBlockedBetween(
  q: Pick<typeof db, "select">, // db, or a transaction
  a: string,
  b: string,
): Promise<boolean> {
  const rows = await q.select({ id: blocks.blockerId }).from(blocks).where(between(a, b)).limit(1);
  return rows.length > 0;
}

// For a list: leaves out the rows whose person (a column) and the viewer are kept apart.
export const notBlockedFrom = (viewerId: string, person: SQLWrapper): SQL =>
  notExists(db.select({ id: blocks.blockerId }).from(blocks).where(between(viewerId, person)));
