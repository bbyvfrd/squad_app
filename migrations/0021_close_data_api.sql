-- Close Supabase's Data API (REST and GraphQL) to both of its roles.
--
-- Nothing in SQUAD uses it: the app reads and writes as the owning `postgres` role, and every
-- rule about who may see what lives in src/lib. Migrations 0007 and 0010 took away the writes
-- and a city. This takes the reads that were left, so /api/v1 is the only way to the data.
--
-- REVOKE ALL on a table also takes the grants on its columns (0010). The policies stay as a
-- second layer in case a read or a write is ever granted again on purpose.
--
-- Hand-authored: drizzle-kit does not track grants.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;--> statement-breakpoint
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;--> statement-breakpoint
-- The same for what later migrations create, as the role that runs them (`postgres`).
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
