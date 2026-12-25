// src/lib/places/client.ts
// Browser-safe place client: the only lib/places module client components call besides its
// types. Never imports lib/db.
import { get } from "@/lib/api/client";
import type { Point } from "@/lib/map/point";
import type { PlaceDetail, PlaceHit } from "./types";

export const placesClient = {
  // `session` names one search: the same for each letter and for the place picked in the end.
  async search(
    { q, near, session }: { q: string; near: Point | null; session: string },
    signal?: AbortSignal,
  ): Promise<PlaceHit[]> {
    const query = new URLSearchParams({ q, session });
    if (near) query.set("near", `${near.lat},${near.lng}`);
    const data = await get(`/api/v1/places?${query}`, signal);
    if (!Array.isArray(data?.items)) throw new Error("Unexpected response");
    return data.items as PlaceHit[];
  },
  async get(id: string, session?: string, signal?: AbortSignal): Promise<PlaceDetail> {
    const query = session ? `?${new URLSearchParams({ session })}` : "";
    const data = await get(`/api/v1/places/${encodeURIComponent(id)}${query}`, signal);
    if (typeof data?.place !== "object" || !data.place) throw new Error("Unexpected response");
    return data.place as PlaceDetail;
  },
};
