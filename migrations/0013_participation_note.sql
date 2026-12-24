-- The optional note a player sends to the organizer with a request.
--
-- Only those two can read it: the part_select policy shows a participation to its player and
-- to the game's organizer, and to nobody else.
ALTER TABLE "participations" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "participations" ADD CONSTRAINT "chk_participations_note" CHECK (char_length(note) between 1 and 200);
