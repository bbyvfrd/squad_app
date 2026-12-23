-- contact_info is replaced by phone and city in 0009. A separate migration, because
-- drizzle-kit asks about renames when one change both drops and adds columns.
-- The app has never written to these tables, so 0009 adds NOT NULL columns without a
-- backfill. Stop here if that is not true of this database.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.venues) OR EXISTS (SELECT 1 FROM public.venue_owner_profiles) THEN
    RAISE EXCEPTION 'venues or venue_owner_profiles is not empty';
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "venues" DROP COLUMN "contact_info";