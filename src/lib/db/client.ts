import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { config } from "@/lib/config";
import * as schema from "./schema";

// Both settings are required behind Supabase's transaction pooler. prepare: see client.test.ts.
// max_pipeline: 1 sends a connection one query at a time. The pooler loses a query sent before
// the last one is answered: the page then loads forever, or shows the answer to someone else's
// query. Version 3 of the driver does not hold to it. See pipelining.integration.test.ts.
export const connection = { max: 5, prepare: false, max_pipeline: 1 };
export const client = postgres(config.databaseUrl, connection);
export const db = drizzle(client, { schema });
