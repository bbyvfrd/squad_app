# Venue cover photos

**Status:** Built 2026-12-24. The founder planned one cover photo per venue as the step after the first venues build, and left the details to the build.
**Extends:** the [venues spec](2026-12-23-venues-design.md)
**Replaced in part (2026-12-29):** a venue has several photos now. The [amenities and photos spec](2026-12-29-venue-amenities-and-photos-design.md) replaces P1, the API and the `photo_id` column below, and adds a third size. The rest still holds.

## Scope

**In:** one optional photo per listing; add, change and remove it in the listing form; show it on venue cards, the venue page and the owner's preview.

**Out:** more photos per venue, cropping, captions, photos of games or people, moderation tools, photos for the demo venues.

## Decisions

| # | Decision | Why |
| --- | --- | --- |
| P1 | Without a photo a listing looks as before: its first sport's tint and icon | Photos stay optional |
| P2 | Only signed-in people can load a photo. The bucket is private and the app serves the file | Venues are shown to signed-in people only |
| P3 | The browser shrinks the photo to 1600px before sending it. The limit is 4 MB | Phone photos are up to 12 MB, and Vercel refuses requests over 4.5 MB |
| P4 | The server encodes every photo again, as WebP in two sizes: `card` (short side 400px) and `page` (long side 1600px) | It drops the location and camera data, and anything hidden in the file |
| P5 | JPEG, PNG and WebP, checked by their first bytes. iPhones hand over a JPEG when a page asks for one | |
| P6 | The photo is sent after the listing is saved. If only the photo fails, the form says so and a retry sends it again to the same venue | A photo needs a venue to belong to |
| P7 | Removing a listing deletes its photo. `scripts/remove-venue.mjs` leaves the file in the private bucket, where nothing serves it | |

## Data and storage

- Migration 0012 adds `venues.photo_id` (uuid, null means none) and makes the private bucket `venue-photos`. No storage policy exists, so the public keys can't read or write it.
- Files are at `<venue id>/<photo id>-<size>.webp`. A new photo gets a new id, so its address changes and a browser can keep each one for good.
- New files are written first, then the listing points to them, then the old ones are deleted. A failed deletion leaves an unused file and is logged as `venue_photo_cleanup_failed`.
- `src/lib/storage/` holds the `FileStorage` interface and its Supabase adapter, the only place that uses `SUPABASE_SERVICE_ROLE_KEY`. Without the key everything but photos works.

## API

| Method and path | Who | Input | Success |
| --- | --- | --- | --- |
| `GET /venues/:id/photo` | signed in | `size` (`card` or `page`), `v` | 200, `image/webp` |
| `PUT /venues/:id/photo` | its owner | the photo as the body | 200 `{ photo: { card, page } }` |
| `DELETE /venues/:id/photo` | its owner | | 204, also when there is none |

`VenueSummary` and `VenueDetail` gain `photo: { card, page } | null`, with the address of each size. `PUT /venues/:id` leaves the photo alone.

New errors: `PHOTO_INVALID` (400) and `PHOTO_TOO_LARGE` (413).
