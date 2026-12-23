CREATE TYPE "public"."account_type" AS ENUM('player', 'venue');--> statement-breakpoint
CREATE TYPE "public"."price_unit" AS ENUM('hour', 'visit');--> statement-breakpoint
ALTER TABLE "venue_owner_profiles" ALTER COLUMN "business_name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "venue_owner_profiles" ALTER COLUMN "contact_phone" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ALTER COLUMN "address" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "account_type" "account_type";--> statement-breakpoint
-- Every account so far is a player.
UPDATE "profiles" SET "account_type" = 'player';--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "city_id" smallint NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "phone" text NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "price_amount" integer;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "price_unit" "price_unit";--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "venues_live_name_idx" ON "venues" USING btree ("name" collate "az-x-icu","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "venues_live_city_idx" ON "venues" USING btree ("city_id") WHERE deleted_at is null;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_price_check" CHECK ((price_amount is null) = (price_unit is null) and (price_amount is null or price_amount between 1 and 10000));