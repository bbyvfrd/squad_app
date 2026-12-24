// src/lib/venues/client.ts
// Browser-safe venue client: the only lib/venues module client components call. Never
// imports lib/db.
import { get, send, sendDelete, sendFile } from "@/lib/api/client";
import type { Page, SportKey } from "@/lib/booking/types";
import type { VenueBody } from "./schemas";
import type { VenuePhoto, VenueSummary } from "./types";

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
  // Keep the key across retries: a replay answers with the venue the first one made.
  async create(
    body: VenueBody,
    idempotencyKey: string,
  ): Promise<{ id: string; replayed: boolean }> {
    const { result, status } = await send<{ id: string }>("POST", "/api/v1/venues", body, "venue", {
      "idempotency-key": idempotencyKey,
    });
    return { id: result.id, replayed: status === 200 };
  },
  // Replaces the whole listing.
  async update(id: string, body: VenueBody): Promise<void> {
    await send("PUT", `/api/v1/venues/${id}`, body, "venue");
  },
  // Replaces the one it has. Sending the same photo again is safe.
  async setPhoto(id: string, photo: Blob): Promise<VenuePhoto> {
    return (await sendFile<VenuePhoto>(`/api/v1/venues/${id}/photo`, photo, "photo")).result;
  },
  async removePhoto(id: string): Promise<void> {
    await sendDelete(`/api/v1/venues/${id}/photo`);
  },
  async remove(id: string): Promise<void> {
    await sendDelete(`/api/v1/venues/${id}`);
  },
};
