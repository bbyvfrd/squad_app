# Profile photos and SQUAD avatars

**Status:** Built 2026-12-24. The founder asked for profile photos, and for avatars drawn by us in the SQUAD style, with men's and women's versions, for everyone without a photo. The rules P1 to P9 are our choices. The founder can change any of them.
**Extends:** the [discovery and profile spec](2026-12-23-discovery-and-profile-design.md). Replaces "No photo" in its F13.

## Scope

**In:** a player adds, fits, changes and removes one photo; twenty avatars to pick from; the picture next to a player's name everywhere it appears; a question about the avatar right after sign-up.

**Out:** pictures for venue accounts, a page to look at someone else's profile or a larger photo, taking a photo inside the app, checking photos automatically, avatars one can put together.

## Rules

| # | Decision | Why |
| --- | --- | --- |
| P1 | There are eight men, eight women and four avatars that are neither: a swimming cap with goggles, a hood, a cap and a beanie | The men's and women's versions the founder asked for, and something true for someone we know nothing about |
| P2 | Who never chose gets one of the four, always the same one | The app doesn't know if someone is a man or a woman. Guessing from a name goes wrong, and being drawn as the other is worse than a cap |
| P3 | "How will you use SQUAD?" asks for Man or Woman, and gives a face from that set by chance. It is as optional as the rest of that screen | Most people get a fitting avatar with one tap |
| P4 | On Profile anyone can pick any of the twenty | |
| P5 | Which set someone picked from is not saved as their gender. Only the avatar is | The app has no use for it |
| P6 | A photo takes the avatar's place. Removing it brings the avatar back, and picking an avatar deletes the photo | One picture at a time, and nothing kept that nobody sees |
| P7 | The photo is fitted into the circle before it is sent: drag, pinch, a slider or the arrow keys. It starts a little above the middle | Lists show it 32 to 48 pixels wide, so a face has to fill it |
| P8 | Everyone signed in can see a player's picture, as they can see the name next to it. The public invite page shows none | |
| P9 | A person can change their photo 30 times an hour | Encoding a photo is the most work a request can ask for |

A photo that shouldn't be there is reported like anything else about a player, with Report on their name. Nobody at SQUAD sees it before other players do, and there is no tool to take one down yet: the founder clears `profiles.photo_id` by hand.

## The avatars

- `scripts/draw-avatars.mjs` draws them from shared parts into `public/avatars/`. Change the script, not the files.
- Flat shapes and no outlines, in the sport tints and the brand's green, steel and linen. No terracotta, because a screen has one terracotta element already. Each has a different silhouette, so it can be told apart at 32 pixels. They look the same in light and dark.
- The keys (`man-1`, `woman-1`, `any-1`) are saved on profiles, so don't rename or reuse them. A key that is gone falls back to one of the four.

## Data

- Migration 0019 adds `profiles.avatar` (a key from `src/lib/profile/avatars.ts`, null until chosen) and `profiles.photo_id` (null means no photo), and makes the private bucket `profile-photos`. The Data API sees neither column, and no storage policy exists.
- Files are at `<profile id>/<photo id>-<size>.webp`. A new photo gets a new id, so its address changes and a browser can keep each one for good.
- The browser sends a 640px square. The server encodes it again as WebP at 144px (`small`, for lists) and 512px (`large`, for one's own profile), which drops the location and camera data and anything hidden in the file.
- New files are written first, then the profile points to them, then the old ones are deleted. A failed deletion leaves an unused file in the private bucket and is logged.
- Deleting an account deletes the photo and the choice of avatar.
- `profiles.avatar_url`, from the first schema, stays unused.

## API

| Method and path | Who | Input | Success |
| --- | --- | --- | --- |
| `GET /players/:id/photo` | signed in | `size` (`small` or `large`), `v` | 200, `image/webp` |
| `PUT /me/photo` | a player | the photo as the body, at most 4 MB | 200 `{ profile }` |
| `DELETE /me/photo` | a player | | 204, also when there is none |
| `PATCH /me/profile` | a player | `avatar`, a key | 200 `{ profile }`. Deletes the photo |

- Every person in an answer, such as an organizer, a roster entry, a request, a chat author or a blocked player, is `{ id, name, picture }`. `picture` is the address to show, whichever kind it is, so a client never works out which avatar someone has.
- `Profile` gains `picture`, `avatar` and `hasPhoto`.
- The avatars themselves are public files at `/avatars/<key>.svg`.
- New errors: `PHOTO_INVALID` (400) and `PHOTO_TOO_LARGE` (413).

## Before it works on a hosted project

Nothing beyond venue photos: the same `SUPABASE_SERVICE_ROLE_KEY`. Without it the avatars work and photos don't.
