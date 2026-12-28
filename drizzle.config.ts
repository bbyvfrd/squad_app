import { defineConfig } from "drizzle-kit";
import { withTls } from "./src/lib/config/database-url.mjs";

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: withTls(process.env.DATABASE_URL ?? ""),
  },
  entities: {
    roles: {
      provider: "supabase",
    },
  },
});
