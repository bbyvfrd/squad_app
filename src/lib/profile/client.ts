// src/lib/profile/client.ts
// Browser-safe profile client: the only lib/profile module client components call for
// writes. A level is saved through bookingClient. Never imports lib/db.
import { send, sendDelete, sendFile } from "@/lib/api/client";
import type { ProfileChangeBody } from "./schemas";

export const profileClient = {
  async update(change: ProfileChangeBody): Promise<void> {
    await send("PATCH", "/api/v1/me/profile", change, "profile");
  },
  async setPhoto(photo: Blob): Promise<void> {
    await sendFile("PUT", "/api/v1/me/photo", photo, "profile");
  },
  async removePhoto(): Promise<void> {
    await sendDelete("/api/v1/me/photo");
  },
};
