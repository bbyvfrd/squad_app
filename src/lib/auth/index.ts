import { config } from "@/lib/config";
import { connection } from "./connection";
import { AuthError } from "./errors";
import type { AccountAdmin, AuthProvider } from "./types";
import { SupabaseAccountAdmin, SupabaseAuthProvider } from "./supabase";

export type { AccountAdmin, AuthProvider, AuthUser, SignUpMeta } from "./types";

export async function getAuthProvider(): Promise<AuthProvider> {
  return SupabaseAuthProvider.fromConfig(config.supabaseUrl, await connection());
}

export function getAccountAdmin(): AccountAdmin {
  if (!config.supabaseServiceRoleKey) throw new AuthError("NOT_CONFIGURED", 503);
  return SupabaseAccountAdmin.fromConfig(config.supabaseUrl, config.supabaseServiceRoleKey);
}
