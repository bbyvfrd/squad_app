# Maps

**Status:** Built 2026-12-24. The founder asked for maps "where it is needed" and that they work without faults, and left the details to the build. This reverses "There is no distance and no near you" in the [discovery spec](2026-12-23-discovery-and-profile-design.md).
**Changed since:** with a key the app shows Google's map, and places and addresses can be searched for, see the [place search spec](2026-12-24-place-search-design.md). What follows describes the free map, which is still there without a key.
**Extends:** the [venues spec](2026-12-23-venues-design.md), the [core loop spec](2026-10-05-core-loop-design.md) and the discovery spec
**Screens:** not drawn. They take the look of the cards, sheets and sport tiles around them.

## Scope

**In:**

- Games and Venues can be seen as a map as well as a list, with the same filters.
- A game's page and a venue's page show the place on a small map that opens to a large one, and a Directions button for the map app the player already has.
- An owner sets the exact spot of a venue, and an organizer the spot of a typed place.
- My location on the map, when the player taps for it, and how far a place is from there.

**Out:** searching for an address, routes inside the app, sorting or filtering by distance, choosing a listed venue on a map in Create game, sharing a live location, a map on the public invite page.

## Decisions

| # | Decision | Why |
| --- | --- | --- |
| M1 | MapLibre GL JS draws the map, over the free vector tiles of [OpenFreeMap](https://openfreemap.org), in our own light and dark colours (`src/lib/map/maplibre-style.ts`) | No account, key or bill, and websites may embed it. It promises no uptime, so the app works without it, and changing the host is one line. Google Maps knows more places in Azerbaijan but needs a billing account |
| M2 | An exact spot is optional everywhere. Without one nothing is lost: the list has the game, and its page offers "Find on a map", which searches a map app for the words | Every venue and game made before this has none |
| M3 | The map is another view of the list, `?view=map`, not a tab. It starts in the player's city when something is within 30 km of its centre, or else shows every result | Filters, Back and a shared link work as they do on the list |
| M4 | Everything at one spot shares a pin. Pins that would overlap become one with a number, and a tap on it comes closer. A tap on a pin opens the same cards as the list. Pins are HTML buttons | A venue can have many games, and a screen reader and a keyboard reach every pin |
| M5 | The browser asks for the location only after a tap on "My location". It stays in the browser: it is not sent to our server or saved | A person's location is private, and the map is useful without it |
| M6 | Choosing a spot: the pin stays in the middle and the map moves under it. Only a view close enough to see the street can be set | A finger never covers the place, and a spot is not set to the middle of a city by mistake |
| M7 | Directions open Google Maps, Waze or Apple Maps, chosen from a sheet | The app can't know which one is installed |
| M8 | The invite page and its API show no coordinates | Strangers can open it, and the place in words is already an open question there |

## Data and API

- Migration 0014 adds `lat` and `lng` to `venues`, `games` and `cities`. Both are set or neither is. The ten cities get their centre.
- The API and the code have `point: { lat, lng } | null`, with six decimals (about 10 cm). It is on `VenueSummary`, `VenueDetail`, `GameSummary` and `GameDetail`. A city has `center`.
- `POST /games` takes `point` with a typed place (`locationText`) only. With a `venueId`, or without a place, it is `INVALID_INPUT`.
- A game at a listed venue shows the venue's current spot. The one saved with the game is for when the listing is gone, like its name and address.
- `GET /games/map` and `GET /venues/map` take the filters of their list and return `{ items }`: everything with a spot, at most 300, soonest first and A to Z.

## When something is missing

| What | What the player sees |
| --- | --- |
| Location refused or off | A message that says how to turn it on. The map stays as it is |
| No connection, or the map host is down | "The map didn't load", Try again and, in the lists, Show list. It also tries again by itself when the connection is back. The pins of what was found stay usable |
| No answer for 20 seconds | The same, and the map still appears if it comes later |
| A browser that can't draw maps (no WebGL 2) | "No map here" and Show list |
| Some places have no spot | "9 of 12 on the map" under the count |
| None of them has | "Not on the map yet" and Show list |
| A cancelled game | No map and no directions |

## Code

- `src/lib/map/maplibre.ts` is the only file that imports MapLibre, and `google.ts` the only one that uses Google's map. `load.ts` fetches the one that is needed when a map is first needed, so other pages don't pay for it. The rest of `src/lib/map/` and `src/components/map/` know only the `MapHandle` interface in `types.ts`.
- The small map on a page loads when it is near the screen.
- The tile host sees the IP address of the browser and which part of the map it shows, as with any embedded map. It gets no account details.

## Tests

- Unit: distance, grouping, links, the style (checked with MapLibre's own validator), and every state above with a map that has no pixels.
- Integration: what the two map reads return, and which spot a game shows.
- e2e: `e2e/maps.spec.ts` runs with WebGL in a browser of its own, over tiles made by the test. It never calls the real host.
