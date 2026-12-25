-- The place on Google Maps that a venue or a typed place was picked as. Google's terms let us
-- keep its id for good, but a spot that came from Google only for 30 days: google_spot_at is
-- when it gave us the one in lat and lng, and null when a person set it (lib/places/renew.ts).
ALTER TABLE "games" ADD COLUMN "google_place_id" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "google_spot_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "google_place_id" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "google_spot_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_google_spot_check" CHECK (google_spot_at is null or (google_place_id is not null and lat is not null));--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_google_spot_check" CHECK (google_spot_at is null or (google_place_id is not null and lat is not null));
