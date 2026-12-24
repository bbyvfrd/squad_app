// src/lib/storage/index.ts
import "server-only";
import { supabaseStorage } from "./supabase-storage";

// Private: the app hands the files out, to signed-in people only. Migration 0012 makes it.
export const venuePhotoFiles = supabaseStorage("venue-photos");
