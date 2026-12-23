-- Block direct writes through Supabase's Data API (REST and GraphQL).
--
-- Supabase granted `anon` and `authenticated` every privilege on the tables in public.
-- Anyone signed in can call the Data API with their own token, and the part_update
-- policy lets a player update their own row, so a player could set their own request to
-- 'approved' and skip the organizer. RLS decides which rows a role may touch, not which
-- status change is allowed: those rules live in src/lib/booking.
--
-- The app is unaffected: it connects as the owning `postgres` role and writes only
-- through /api/v1. SELECT is left as it is, still filtered by RLS. The write policies
-- stay as a second layer in case a write is ever granted again on purpose.
--
-- Hand-authored: drizzle-kit does not track grants.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon, authenticated;--> statement-breakpoint
-- The same for tables that later migrations create. This covers objects created by the
-- role that runs the migrations (`postgres`).
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;
