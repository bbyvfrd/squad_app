-- One cover photo per venue. photo_id names its files in the bucket, and null means none.
ALTER TABLE "venues" ADD COLUMN "photo_id" uuid;--> statement-breakpoint
-- The bucket the files are in. Private, and no policy lets anon or authenticated in: only
-- signed-in people see venues, so /api/v1/venues/:id/photo hands the photos out.
--
-- The storage service makes storage.buckets. A local stack started without that service has no
-- such table, and everything but photos works there.
--
-- Hand-authored: drizzle-kit does not track buckets.
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('venue-photos', 'venue-photos', false, 4194304, ARRAY['image/webp'])
    ON CONFLICT (id) DO UPDATE SET
      public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
  ELSE
    RAISE NOTICE 'No storage service here: the venue-photos bucket was not made';
  END IF;
END $$;
