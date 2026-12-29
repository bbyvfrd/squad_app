// src/lib/storage/supabase-storage.ts
// The only file that talks to Supabase Storage. It uses the service role key, which skips
// every policy: the caller checks who may read or write.
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "@/lib/config";
import type { FileStorage } from "./types";

let client: SupabaseClient | undefined;

// Made on first use, so an environment without the key fails only where files are used.
function files(bucket: string) {
  if (!client) {
    if (!config.supabaseServiceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
    client = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return client.storage.from(bucket);
}

// Storage answers a missing file with 404, or with 400 and the real code in the body.
function isMissing(error: object): boolean {
  const { status, statusCode } = error as { status?: number; statusCode?: string };
  return status === 404 || statusCode === "404";
}

export function supabaseStorage(bucket: string): FileStorage {
  return {
    async put(path, bytes, contentType) {
      const { error } = await files(bucket).upload(path, bytes, { contentType, upsert: true });
      if (error) throw error;
    },
    async get(path) {
      const { data, error } = await files(bucket).download(path);
      if (error) {
        if (isMissing(error)) return null;
        throw error;
      }
      return new Uint8Array(await data.arrayBuffer());
    },
    async remove(paths) {
      const { error } = await files(bucket).remove(paths);
      if (error) throw error;
    },
  };
}
