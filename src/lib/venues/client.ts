// src/lib/venues/client.ts
// Browser-safe venue client: the only lib/venues module client components call. Never
// imports lib/db.
import { get, send, sendDelete, sendFile } from "@/lib/api/client";
import type { Page, SportKey } from "@/lib/booking/types";
import type { VenueBody } from "./schemas";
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
  // Adds one after the others. The key becomes the photo's id: keep it across retries.
  async addPhoto(id: string, photo: Blob, idempotencyKey: string): Promise<void> {
    await sendFile("POST", `/api/v1/venues/${id}/photos`, photo, "photo", {
      "idempotency-key": idempotencyKey,
    });
  },
  // The photos it keeps, in their order. The others are deleted.
  async arrangePhotos(id: string, ids: string[]): Promise<void> {
    await send("PUT", `/api/v1/venues/${id}/photos`, { ids }, "photos");
  },
  async remove(id: string): Promise<void> {
    await sendDelete(`/api/v1/venues/${id}`);
  },
};
