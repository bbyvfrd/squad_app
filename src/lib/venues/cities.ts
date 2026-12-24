// src/lib/venues/cities.ts
import "server-only";
import { eq } from "drizzle-orm";
import type { db } from "@/lib/db/client";
import { cities } from "@/lib/db/schema";

// The id behind a city key, or null for an unknown one: each write refuses that with its own
// error. `q` is the database or a transaction.
export async function findCityId(
  q: Pick<typeof db, "select">,
  key: string,
): Promise<number | null> {
  const [city] = await q.select({ id: cities.id }).from(cities).where(eq(cities.key, key));
  return city?.id ?? null;
}
