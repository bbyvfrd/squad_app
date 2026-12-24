-- What a player last knew about a game's time and place, once its organizer changed them:
-- {"startsAt", "endsAt", "place", "at"}. Null when there is nothing new to show them.
--
-- As with the note, only the player and the game's organizer can read it (part_select), and
-- no role may write it through the Data API (0007).
ALTER TABLE "participations" ADD COLUMN "changed_from" jsonb;
