---
paths:
  - "src/lib/booking/**/*"
  - "src/lib/venues/**/*"
  - "src/lib/profile/**/*"
  - "src/lib/notifications/**/*"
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

- Components write only through a client: `bookingClient` in `src/lib/booking/client.ts`, `venuesClient` in `src/lib/venues/client.ts`, `profileClient` in `src/lib/profile/client.ts` or `notificationsClient` in `src/lib/notifications/client.ts`. A client must never import `lib/db`.
- `attemptWrite` asks for `router.refresh()` only when the server answered. Refreshing while offline becomes a hard navigation and loses the user's input.
- The create form refreshes only after a success: it replaces itself with the new game, then refreshes so Back shows current data.

## Venues

- Venue logic is in `src/lib/venues/`, built like `src/lib/booking/`: pages call its reads, the browser writes through `venuesClient`.
- Removing a listing sets `deleted_at` and keeps the row, because games still point to it. Every read of a venue filters on it.
- `games.location_text` is saved with the venue's name and address when the venue is picked. That is what a game shows once the listing is gone.
- An exact spot is `lat` and `lng` in the database and `point` everywhere else (`src/lib/map/point.ts`). A game at a listed venue shows the venue's spot, and its own copy once the listing is gone. `GameInvite` has none on purpose: strangers can read it.
- A venue's one photo is written only by `src/lib/venues/photos.ts`. Every upload is encoded again, which drops its location data. The bucket is private, and `/api/v1/venues/:id/photo` serves it to signed-in people.

## Profile

- Profile logic is in `src/lib/profile/`: the page calls its reads, the browser writes through `profileClient`. A level is saved through `bookingClient`.
- A profile, its city and its stats are shown only to their owner.

## Notifications

- `notify()` in `src/lib/notifications/notify.ts` is the only way to tell someone something. Call it inside the transaction of the change it is about. The [spec](../../docs/engineering/specs/2026-12-24-notifications-design.md) shows how to add a kind.
- Save no words. `text.ts` makes them from the game as it is now.
- `/api/jobs/reminders` is public: keep it free of input and of anything it could tell.

## Schema

- Identity is split: `profiles`, plus optional `client_profiles` and `venue_owner_profiles`. `profiles.account_type` says which one an account uses; only `claimAccountType` in `src/lib/auth/account.ts` sets it. A person's phone number lives only in `auth.users`. A venue's public phone is in `venues`, and the owner's contact phone in `venue_owner_profiles`.
- Never grant writes back to `anon` or `authenticated`. Migration 0007 revoked them because a player could approve their own request through the Supabase Data API.
- Never grant them SELECT on all of `profiles` or on all tables either. Migration 0010 grants the columns by name to keep `city_id` private, so a new column stays hidden until a migration grants it.
- Read the SQL that drizzle-kit generates. It can drop a column before the policies that depend on it, and `migrate` can fail without printing an error. Reorder by hand when needed.
