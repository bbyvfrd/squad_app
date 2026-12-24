// src/lib/safety/client.ts
// Browser-safe safety client: the only lib/safety module client components call for writes.
// Never imports lib/db.
import { send, sendDelete } from "@/lib/api/client";
import type { ReportBody } from "./schemas";

export const safetyClient = {
  async report(body: ReportBody): Promise<void> {
    await send("POST", "/api/v1/reports", body, "report");
  },
  async block(playerId: string): Promise<void> {
    await send("PUT", `/api/v1/me/blocks/${playerId}`, {}, "block");
  },
  async unblock(playerId: string): Promise<void> {
    await sendDelete(`/api/v1/me/blocks/${playerId}`);
  },
};
