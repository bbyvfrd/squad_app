// src/lib/venues/client.ts
// Browser-safe venue client: the only lib/venues module client components call. Never
// imports lib/db.
import { get, send } from "@/lib/api/client";
import type { Page, SportKey } from "@/lib/booking/types";
import type { VenueSummary } from "./types";

export const venuesClient = {
  // One page of live venues, A to Z. The Create game picker reads it.
  async list(q: { sport?: SportKey; q?: string }, signal?: AbortSignal) {
    const query = new URLSearchParams();
    if (q.sport) query.set("sport", q.sport);
    if (q.q) query.set("q", q.q);
    const data = await get(query.size ? `/api/v1/venues?${query}` : "/api/v1/venues", signal);
    if (!Array.isArray(data?.items)) throw new Error("Unexpected response");
    return data as Page<VenueSummary>;
  },
  // Venue setup. A repeat keeps the first details and succeeds.
  async createProfile(body: { businessName: string; contactPhone: string }): Promise<void> {
    await send("POST", "/api/v1/me/venue-profile", body, "venueProfile");
  },
};
