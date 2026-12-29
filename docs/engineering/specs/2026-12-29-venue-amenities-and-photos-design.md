# Venue amenities, several photos and larger cards

**Status:** Built 2026-12-29 on the founder's ask: a bare-minimum list of amenities "like airbnb does", several photos per venue, and venue cards with larger photos that can be swiped in the list. The founder left the list and the details to the build, so everything below can still be changed.
**Extends:** the [venues spec](2026-12-23-venues-design.md)
**Replaces:** the photo part of the [venue photos spec](2026-12-24-venue-photos-design.md): one photo per venue and its API. How a photo is checked, encoded and stored is still described there.

## Scope

**In:** eight amenities that an owner ticks and a player sees on the venue page; up to 8 photos per venue in the owner's order; larger cards in the Venues list and on the owner's dashboard; a full-screen view of the photos.

**Out:** filtering venues by amenity, amenities an owner types, a price or a note per amenity, dragging photos into order, cropping, captions, video, photos from players, photos for the demo venues.

## Amenities

| # | Decision | Why |
| --- | --- | --- |
| A1 | Eight, always in this order: Parking, Changing rooms, Showers, Toilets, Lights, Indoor or covered, Gear rental, Cafe | What someone needs to know before they agree to play there. Wi-Fi, lockers, air conditioning and the like don't change that |
| A2 | Optional. A venue that ticked none has no Amenities section | An empty list would read as "has nothing" |
| A3 | The page lists only what a venue has, never what it lacks | An owner who skipped one would seem to say no |
| A4 | They are on the venue page and in the preview, not on the cards | A card has its name, place, sports and price already |

## Photos

| # | Decision | Why |
| --- | --- | --- |
| F1 | Up to 8 per venue. The first is the cover | Enough for the pitch, the changing rooms and the entrance |
| F2 | An owner picks several at once. A tap on one opens a sheet with "Make it cover" and "Remove photo". There is no other ordering | The cover is the one place where the order matters, and dragging is hard on a phone |
| F3 | Nothing is sent before the form is saved. The button counts them: "Photo 2 of 5" | As with every other field: leaving the form changes nothing |
| F4 | If some fail, the venue is saved, the form says so, and a retry sends only the missing ones. Each photo keeps its key, so none is added twice | Phone connections drop |
| F5 | On the venue page a tap opens the photo whole, over the full screen, on dark in both themes. Close, Escape and the phone's Back leave it | The page cuts off the edges to fill the space |

## Cards

| # | Decision | Why |
| --- | --- | --- |
| C1 | In the Venues list and on the owner's dashboard the photo goes across the whole card, 16:9, and is swiped there. A tap on it opens the venue | The founder's ask |
| C2 | Without a photo the card shows the court of the venue's first sport, drawn in lines on the sport's tint, and a tile for each sport | Most venues have no photo yet. The card should look finished without one |
| C3 | The small card stays under the map and in search | There is less room, and other results beside it |
| C4 | Only the first photo is fetched. The next one comes when someone reaches for it | A list of 20 venues could fetch 160 photos |
| C5 | Swiping is the browser's own scrolling. A mouse gets arrows. For a keyboard and a screen reader the card stays one link | The photos lead to the same page as the words under them |

## Data and storage

- Migration 0022 adds `venues.amenities` (text[]) and `venues.photo_ids` (uuid[]), both empty by default, and copies each `photo_id` into the new list.
- `venues.photo_id` stays and nothing reads it. A version of the app from before this change can still run on the database, during a deploy or after a rollback. A later migration can drop it.
- The keys of the amenities are in `AMENITY_KEYS` in `src/lib/venues/types.ts`. The app checks them, not the database, so adding one needs no migration. Their names and icons are in `src/lib/ui/mappings.ts`.
- There is a third size, `wide` (covers 800 by 480), for the cards. A photo from before 2026-12-29 has no such file and shows its `page` size instead.
- Two changes to one venue's photos take turns through a lock on its row, so photos sent at the same time are all kept.
- An owner can send 120 photos an hour.

## API

| Method and path | Who | Input | Success |
| --- | --- | --- | --- |
| `POST /venues/:id/photos` | its owner | the photo as the body, optional `Idempotency-Key` | 201 `{ photo }`, or 200 when that key added it before |
| `PUT /venues/:id/photos` | its owner | `{ ids }`: the photos to keep, in order | 200 `{ photos }` |
| `GET /venues/:id/photos/:photoId` | signed in | `size` (`card`, `wide` or `page`) | 200, `image/webp`, kept by the browser for good |

- `PUT` deletes every photo that is left out. An id the venue doesn't have is ignored: it may have been removed on another device.
- `VenueSummary` and `VenueDetail` have `photos: { id, card, wide, page }[]` in place of `photo`. `VenueDetail` also has `amenities`.
- `POST /venues` and `PUT /venues/:id` take `amenities`, none by default. Neither touches the photos.
- `/venues/:id/photo` is gone.

New error: `PHOTO_LIMIT` (409), "A venue can have up to 8 photos."
