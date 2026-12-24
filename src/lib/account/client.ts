// src/lib/account/client.ts
// Browser-safe account client: the only lib/account module client components call. Never
// imports lib/db.
import { send } from "@/lib/api/client";

export const accountClient = {
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await send("PUT", "/api/v1/me/password", { currentPassword, newPassword }, "account");
  },
  // Emails a code to the new address.
  async startEmailChange(email: string, password: string): Promise<void> {
    await send("POST", "/api/v1/me/email", { email, password }, "account");
  },
  async finishEmailChange(email: string, code: string): Promise<void> {
    await send("PUT", "/api/v1/me/email", { email, code }, "account");
  },
  async deleteAccount(password: string): Promise<void> {
    await send("POST", "/api/v1/me/deletion", { password }, "account");
  },
};
