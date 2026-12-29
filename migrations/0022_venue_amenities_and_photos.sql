-- What a venue has, such as parking or showers: keys of AMENITY_KEYS in src/lib/venues/types.ts.
-- The app checks them, so that the list can grow without a migration.
ALTER TABLE "venues" ADD COLUMN "amenities" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
-- A venue has several photos now, in order, and the first is its cover. Each names its files in
-- the bucket, as photo_id did. That column stays, unused, so that the version of the app that is
-- running while this one is deployed, or that a rollback brings back, can still read venues.
ALTER TABLE "venues" ADD COLUMN "photo_ids" uuid[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
UPDATE "venues" SET "photo_ids" = ARRAY["photo_id"] WHERE "photo_id" IS NOT NULL;
