-- What a person looks like in the app. avatar is a key of src/lib/profile/avatars.ts, and null
-- until they choose one. photo_id names the files of their photo in the bucket, and null means
-- no photo. Neither is granted to anon or authenticated (see 0010): the app hands out pictures.
ALTER TABLE "profiles" ADD COLUMN "avatar" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "photo_id" uuid;--> statement-breakpoint
-- The bucket, as in 0012. Private, and no policy lets anon or authenticated in: only signed-in
-- people see each other, so /api/v1/players/:id/photo hands the photos out.
--
-- Hand-authored: drizzle-kit does not track buckets.
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('profile-photos', 'profile-photos', false, 4194304, ARRAY['image/webp'])
    ON CONFLICT (id) DO UPDATE SET
      public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
  ELSE
    RAISE NOTICE 'No storage service here: the profile-photos bucket was not made';
  END IF;
END $$;
