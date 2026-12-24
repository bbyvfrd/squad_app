-- The exact spot of a place, for the map: a venue's, a game's (at a typed place, or a copy of
-- its venue's) and the centre of each city, where a map without a spot starts. Null means the
-- spot is not known.
ALTER TABLE "cities" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "cities" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "cities" ADD CONSTRAINT "cities_point_check" CHECK ((lat is null) = (lng is null) and (lat is null or (lat between -90 and 90 and lng between -180 and 180)));--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_point_check" CHECK ((lat is null) = (lng is null) and (lat is null or (lat between -90 and 90 and lng between -180 and 180)));--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_point_check" CHECK ((lat is null) = (lng is null) and (lat is null or (lat between -90 and 90 and lng between -180 and 180)));--> statement-breakpoint
-- A city added later without a centre is fine: its maps start with the whole country.
UPDATE "cities" SET "lat" = c.lat, "lng" = c.lng
FROM (VALUES
  ('baku',        40.3797, 49.8486),
  ('ganja',       40.6828, 46.3606),
  ('sumqayit',    40.5897, 49.6686),
  ('mingachevir', 40.7703, 47.0489),
  ('lankaran',    38.7529, 48.8475),
  ('shaki',       41.2000, 47.1760),
  ('yevlakh',     40.6172, 47.1500),
  ('nakhchivan',  39.2090, 45.4122),
  ('shirvan',     39.9450, 48.9380),
  ('khirdalan',   40.4481, 49.7550)
) AS c(key, lat, lng)
WHERE "cities"."key" = c.key;
