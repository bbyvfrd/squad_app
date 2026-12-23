import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { config } from "@/lib/config";
import * as schema from "./schema";

// prepare: false is required behind Supabase's transaction pooler (see client.test.ts).
export const client = postgres(config.databaseUrl, { max: 5, prepare: false });
export const db = drizzle(client, { schema });
