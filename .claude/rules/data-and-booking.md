---
paths:
  - "src/lib/booking/**/*"
  - "src/lib/venues/**/*"
  - "src/lib/places/**/*"
  - "src/lib/profile/**/*"
  - "src/lib/chat/**/*"
  - "src/lib/notifications/**/*"
  - "src/lib/safety/**/*"
  - "src/lib/db/**/*"
  - "src/app/api/v1/**/*"
  - "src/components/booking/**/*"
  - "src/app/(client)/**/*"
  - "migrations/**/*"
---

# Data and booking

## Core-loop writes

- All create, request, approve, decline and cancel logic goes through `src/lib/booking/`. Pages call its reads directly; writes go through `/api/v1`.
- Request, decision and cancel transactions lock the game row first (`SELECT … FOR UPDATE`).
- Database constraints make writes idempotent, such as `UNIQUE(game_id, player_id)`. `POST /api/v1/games` also accepts an `Idempotency-Key`, one fresh UUID per game.
- The organizer takes a spot: creating a game adds them as an approved participation.
- A player can request again after cancelling their own request, but not after being declined or removed. `cancelled_by` records who cancelled.
- A pending request on a full game is on its waitlist, ordered by `requested_at`. It has no status of its own, and only the organizer's approval gives a spot.
- An edit that changes the time or place keeps every spot and records what each player last knew in `participations.changed_from`, until they say they saw it.
- Cancelling a game changes only the game's status. A game is read-only once it starts.

## Browser writes

- Components write only through a client: `bookingClient` in `src/lib/booking/client.ts`, `venuesClient` in `src/lib/venues/client.ts`, `profileClient` in `src/lib/profile/client.ts`, `chatClient` in `src/lib/chat/client.ts` or `notificationsClient` in `src/lib/notifications/client.ts`. A client must never import `lib/db`.
- `attemptWrite` asks for `router.refresh()` only when the server answered. Refreshing while offline becomes a hard navigation and loses the user's input.
- The create form refreshes only after a success: it replaces itself with the new game, then refreshes so Back shows current data.

## Venues

- Venue logic is in `src/lib/venues/`, built like `src/lib/booking/`: pages call its reads, the browser writes through `venuesClient`.
- Removing a listing sets `deleted_at` and keeps the row, because games still point to it. Every read of a venue filters on it.
- `games.location_text` is saved with the venue's name and address when the venue is picked. That is what a game shows once the listing is gone.
- An exact spot is `lat` and `lng` in the database and `point` everywhere else (`src/lib/map/point.ts`). A game at a listed venue shows the venue's spot, and its own copy once the listing is gone. `GameInvite` has none on purpose: strangers can read it.
- Google lets us keep a place's id for good, a spot of its own for 30 days, and its names and addresses not at all. Write every spot with `spotColumns` or `changedSpotColumns` from `src/lib/places/columns.ts`, which note whose spot it is, and never save a name or an address from Google that nobody confirmed in a form.
- A venue's photos are written only by `src/lib/venues/photos.ts`, under a lock on the venue. `venues.photo_ids` holds them in order, and the first is the cover; `photo_id` is unused. Every upload is encoded again, which drops its location data. The bucket is private, and `/api/v1/venues/:id/photos/:photoId` serves them to signed-in people. `next.config.ts` leaves the caching of that address to the route.
- The amenities are `AMENITY_KEYS` in `src/lib/venues/types.ts`. The database takes any text, so check them with `venueSchema`.

## Profile

- Profile logic is in `src/lib/profile/`: the page calls its reads, the browser writes through `profileClient`. A level is saved through `bookingClient`.
- A profile, its city and its stats are shown only to their owner. Everyone else gets a `Person`: id, name and picture.
- Build a `Person` with `personColumns` and `toPerson` from `src/lib/booking/reads.ts`, never by hand. `picture` is the address of their photo or their avatar.
- The photo is written only by `src/lib/profile/photos.ts`, and picking an avatar deletes it. The bucket is private, and `/api/v1/players/:id/photo` serves it to signed-in people.
- The app doesn't know anyone's gender and must not guess it. Without a choice, `avatarOf` gives one of the avatars that are neither.

## Game chat

- Chat logic is in `src/lib/chat/`. Every read and write starts with `chatFor` in `access.ts`: the organizer and players with a confirmed spot, checked each time.
- Every change to a chat takes its number from `nextChange` in `writes.ts`. Writing to `game_messages` without it makes open chats miss the change.
- The text of a removed message stays in the table for reports. Never return it to anyone in the chat.
- What someone the reader blocked wrote is left out: `seenBy` in `reads.ts` for messages and counts, `blockersOf` for notifications. The organizer sees everything in their own game.
- The three tables have no policy.

## Notifications

- `notify()` in `src/lib/notifications/notify.ts` is the only way to tell someone something. Call it inside the transaction of the change it is about. The [spec](../../docs/engineering/specs/2026-12-24-notifications-design.md) shows how to add a kind.
- Save no words. `text.ts` makes them from the game as it is now.
- `/api/jobs/reminders` is public: keep it free of input and of anything it could tell.

## Blocking and reports

- Logic is in `src/lib/safety/`; the browser writes through `safetyClient`. `PersonSheet` is the one way to report or block someone.
- A block works both ways: a list of games, or a way to join one, must leave out people blocked either way, with `notBlockedFrom` or `isBlockedBetween` from `src/lib/safety/blocked.ts`. The refusal is `NOT_FOUND`, never that there is a block.
- Someone who still has a spot or a waiting request in a game sees it. A declined, removed or cancelled one doesn't count: the game is hidden from its page and from My games. A game chat is the exception: there a block only hides from the one who blocked, see above.

## Schema

- Identity is split: `profiles`, plus optional `client_profiles` and `venue_owner_profiles`. `profiles.account_type` says which one an account uses; only `claimAccountType` in `src/lib/auth/account.ts` sets it. A person's phone number lives only in `auth.users`. A venue's public phone is in `venues`, and the owner's contact phone in `venue_owner_profiles`.
- Never grant anything to `anon` or `authenticated`. They are the roles of the Supabase Data API, which the app doesn't use. Migration 0007 took away their writes, because a player could approve their own request, and 0021 the reads that were left. A new table starts closed.
- Read the SQL that drizzle-kit generates. It can drop a column before the policies that depend on it, and `migrate` can fail without printing an error. Reorder by hand when needed.
