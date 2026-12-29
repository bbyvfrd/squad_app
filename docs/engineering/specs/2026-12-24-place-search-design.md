# Place search and Google Maps

**Status:** Built 2026-12-24. The founder asked for "a real google maps integrated to search for places when creating a game", with real addresses and venues, a way to create a game from a venue, and an address step on a screen of its own. The founder decided on those; the choices below were made while building, and the founder can change any of them.
**Extends:** the [maps spec](2026-12-24-maps-design.md) (M1 changes, the rest stays), the [venues spec](2026-12-23-venues-design.md) (V9) and the [core loop spec](2026-10-05-core-loop-design.md)
**Screens:** the location screen takes the place of boards 53 and 54 of the [Venues boards](../../design/screens/venues/README.md). The rest is not drawn.

## Scope

**In:**

- One search in Create game and Edit game for SQUAD's venues, places and addresses, on a screen of its own.
- The same search fills in the address of a venue in the owner's form.
- Google's map everywhere the app shows one, in SQUAD's colours, light and dark.
- "Create game here" on every venue in the list, on the map and on its page.

**Out:** photos, ratings and opening hours from Google, routes inside the app, ordering by distance, search by voice, a place from Google as a venue nobody runs.

## Decisions

| # | Decision | Why |
| --- | --- | --- |
| P1 | With a browser key the app shows Google's map. Without one it shows the free map of the maps spec | Local work, CI and the Docker image need no account, and a lost key doesn't take the maps away |
| P2 | Search needs both keys. Our server asks Google, never the browser | Google's places may be shown only with Google's map. The server's key stays secret, and a native app gets the same search |
| P3 | Of a place we keep Google's id for good, and its spot for 30 days at most. A job renews the spot after 25 days and drops it at 30. A pin that a person moved or set is theirs and stays. The address of a game's place is asked for each time and never saved | These are [Google's terms](https://cloud.google.com/maps-platform/terms/maps-service-terms). The id alone finds the rest again |
| P4 | The name of a place is the organizer's. It starts as Google's and they can change it | Players know a pitch by the name people use. What someone confirms in a form is theirs, as in Google's own example of an address form. The same goes for a venue's address, which the owner checks before saving |
| P5 | Choosing a place is a screen over the form, with Back: find, then check, then done. A listed venue needs no check | The keyboard hid the form, and fields that appeared under it while typing confused people |
| P6 | The keyboard comes only with a tap on the search box. The box and "Put a pin on the map" stay in place while the results change, and the screen ends where the keyboard begins | Everything someone can do is seen before they type |
| P7 | Venues come first, then Google's places under its name. Where Google knows nothing or doesn't answer, the typed name can be used alone | A venue on SQUAD has more to show. Many yards and pitches are on no map |
| P8 | A venue's card has a second link under it, "Create game here" | A link can't be inside another link, and the whole card already leads to the venue |
| P9 | A person can search 200 times and open 100 places an hour, and Google stops at a daily number that we set there | Every question counts towards the monthly free amount. The daily number is the only real limit on the bill |

## What it costs

Checked on 2026-12-24 at [Google's price list](https://developers.google.com/maps/billing-and-pricing/pricing). Free each month: 10,000 maps, 10,000 search requests and 10,000 places opened. A daily limit of 300 for each stays inside that, and what is over it fails without a bill. The app then says that search isn't available, or shows "The map didn't load" with the list.

A map is counted when it is drawn. The small ones are drawn only near the screen.

## Setting it up

1. In Google Cloud, a project with billing, and two services turned on: Maps JavaScript API and Places API (New).
2. A browser key: only our own addresses, and Maps JavaScript API only.
3. A server key: Places API (New) only.
4. A limit of 300 a day on each service, under Quotas.
5. In the hosting project, `GOOGLE_MAPS_BROWSER_KEY` and `GOOGLE_PLACES_KEY`. The next deploy uses them.

Before the app opens to the public, its terms and privacy pages must say that it uses Google Maps, and link to Google's. It has neither page yet.

## Data and API

- Migration 0020 adds `google_place_id` and `google_spot_at` to `venues` and `games`. `google_spot_at` is when Google gave the spot in `lat` and `lng`, and null when a person set it.
- The API and the code have `googlePlace: { id, ownSpot } | null` beside `point`, on `VenueDetail`, `GameDetail`, and in the bodies that create and change them. It follows the rules of `point`: for a typed place or a venue, never with a `venueId`.
- `GET /places?q=&near=&session=` returns `{ items: [{ id, name, area }] }`. `q` has 3 to 80 characters, `near` is `lat,lng`. Whole cities and countries are left out.
- `GET /places/:id?session=` returns `{ place: { id, address, point, city } }`. The address is the street alone, without Google's plus codes ("975V+J69"), and is null when nothing else is left. `city` is the one of ours that it names, or the closest within 40 km, so that all of Baku's peninsula counts as Baku.
- `session` is a UUID the client makes for one search and sends up to the pick. Google counts it as one.
- Errors: `PLACES_OFF` (503) without keys, over the limit or without an answer, `NOT_FOUND` for a place Google no longer has, `RATE_LIMITED` for one person's limit.
- `POST /api/jobs/places` renews and drops spots. It runs with the reminders every 10 minutes, asks for at most 20 places a run, and only for venues still listed and games still to come.
- Saving a venue or a game again with the same spot doesn't make the spot newer.

## When something is missing

| What | What the person sees |
| --- | --- |
| No keys | The free map. The search finds venues, and any name can be used with a pin and a city |
| Google doesn't answer, or the day's limit is reached | "Search isn't available right now." Venues and the typed name still work |
| Nothing found | "Nothing found there." and the typed name |
| The place picked doesn't load | "That place didn't load. Try again." |
| Venues don't load | "Venues didn't load" and Try again. Places still work |
| Google refuses the browser key | "The map didn't load", and Show list in the lists |
| A place with no pin | "Add a pin and players get directions to it." |
| A spot that was dropped | The game keeps its name and city, without a map until the job gets the spot back |

## Code

- `src/lib/places/google.ts` is the only file that asks Google for places. `src/lib/map/google.ts` is the only one that uses its map, through the same `MapHandle` as MapLibre.
- `mapsSetup()` in `src/lib/places/setup.ts` tells both layouts what this installation has, and `useMapsSetup()` tells the components. The browser key is read when a page is asked for, so changing it needs no build.
- `src/lib/places/columns.ts` turns a spot into columns and back. Every write of a spot goes through it, or Google's 30 days would not be counted.
- Google's colours are set in `src/lib/map/google-style.ts`. Its logo and terms must stay in sight: with cards over the map, the map ends where they begin.
- Google's search results stand under the words "Google Maps", written its way.

## Tests

- Unit: the requests to Google and every way its answer can fail, with nothing leaving the machine, the location screen with and without Google, reading addresses, and the camera.
- Integration: what is stored, how long, and what the job renews and drops.
- e2e: `e2e/places.spec.ts` has the whole way with a stand-in for Google's map and search. `e2e/maps.spec.ts` has the free map. No test asks the real Google, also against staging, so the look of its map in our colours has to be checked by eye there.
