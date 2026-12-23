CREATE TYPE "public"."participation_actor" AS ENUM('player', 'organizer');--> statement-breakpoint
ALTER TABLE "participations" ADD COLUMN "cancelled_by" "participation_actor";--> statement-breakpoint
-- Existing cancelled rows predate removals, so they were the player's own cancel.
UPDATE "participations" SET "cancelled_by" = 'player' WHERE "status" = 'cancelled' AND "cancelled_by" IS NULL;--> statement-breakpoint
ALTER TABLE "participations" ADD CONSTRAINT "chk_participations_cancelled_by" CHECK ((status = 'cancelled') = (cancelled_by is not null));