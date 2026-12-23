---
paths:
  - "src/lib/booking/**/*"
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
- Cancelling a game changes only the game's status. A full game takes no new requests, and a game is read-only once it starts.

## Browser writes

- Components write only through `bookingClient` in `src/lib/booking/client.ts`, which must never import `lib/db`.
- `attemptWrite` asks for `router.refresh()` only when the server answered. Refreshing while offline becomes a hard navigation and loses the user's input.
- The create form refreshes only after a success: it replaces itself with the new game, then refreshes so Back shows current data.

## Schema

- Identity is split: `profiles`, plus optional `client_profiles` and `venue_owner_profiles`. Phone numbers live only in `auth.users`.
- Never grant writes back to `anon` or `authenticated`. Migration 0007 revoked them because a player could approve their own request through the Supabase Data API.
- Read the SQL that drizzle-kit generates. It can drop a column before the policies that depend on it, and `migrate` can fail without printing an error. Reorder by hand when needed.
