# Editing a game, and a waitlist for a full one

**Status:** Built 2026-12-24. The founder asked for every feature an app like this needs. We picked these two from that ask, and the rules E1 to E7 and W1 to W6 are our choices. The founder hasn't confirmed them one by one and can change any of them.
**Extends:** the [core loop spec](2026-10-05-core-loop-design.md). Replaces its D3 (a full game takes no requests) and "Out: editing a game".

## Scope

**In:** the organizer changes a game after posting it; players with a spot or a request see what changed; players can ask for a spot in a full game and see their place in line.

**Out:** changing the sport, moving a game that has started, a second confirmation after a change, filling a freed spot automatically, a limit on the waitlist, reordering it.

## Editing

| # | Decision | Why |
| --- | --- | --- |
| E1 | The organizer can change everything except the sport, until the game starts or is cancelled | Players asked to play that sport. Another sport is another game |
| E2 | When the time or place changes, everyone keeps their spot or request | Approval confirms the spot, and there is no second confirmation. Dropping people would punish them for the organizer's change |
| E3 | Each of those players sees what the time or place was, until they press "Got it". They also get a notification | This is what makes E2 fair: nobody turns up at the old place without having been told |
| E4 | After several changes, a player sees the terms they last knew. If a game moves back to those, the notice goes away | They compare with what they remember, not with a step in between |
| E5 | The organizer sees "Hasn't seen the change" beside a player in Manage requests | They know whom to call |
| E6 | A new title, notes, level or capacity, or a pin moved on the same place, is not announced | None of them changes whether someone can come |
| E7 | Capacity can't go below the confirmed players. To go lower, the organizer removes someone first | Who loses a spot is a choice for a person, not a side effect |

## Waitlist

| # | Decision | Why |
| --- | --- | --- |
| W1 | A pending request on a full game is the waitlist. There is no new status | Every view keeps the one participation model, and a request made before the game filled up keeps its place |
| W2 | The order is the time of the request. Leaving and joining again starts at the end | |
| W3 | A player sees their number and how many are waiting. Only the organizer sees who | Nobody else could see pending requests before either |
| W4 | When a spot is free, the organizer decides who gets it. Nobody moves up by themselves | Approval by the organizer is a locked decision |
| W5 | The organizer may approve out of order. The list shows the numbers | They know who fits the game |
| W6 | A spot opens when a player leaves or is removed, or when the organizer adds spots | |

## Data

- No new table and no new status. Migration 0017 adds `participations.changed_from` (jsonb, null means nothing new to show): `{ startsAt, endsAt, place, at }`, the terms the player last knew and when they last changed.
- An edit locks the game row first, like every other write to a game, so it can't race an approval for the last spot.
- "Got it" names the change it answers. A change made in between stays unseen.
- The waitlist position is counted when a page is read, by `requested_at` and then id. Nothing stores it.

## API

| Method and path | Who | Input | Success |
| --- | --- | --- | --- |
| `PATCH /games/:id` | its organizer | `{ action: "edit", title?, startsAt?, endsAt?, capacity?, place?, skillLevel?, notes? }` | 200 `{ game: { id } }` |
| `POST /games/:id/participations` | player | as before, now also on a full game | 201, with `waitlistPosition` (a number, or null when the game has spots) |
| `PATCH /participations/:id` | the player | `{ action: "seen", changedAt }` | 200 `{ participation }` |

- A field left out of an edit stays as it is, and null empties an optional one. `place` is `{ locationText, city, point, venueId }` and is replaced as a whole. An unknown field, `sport` included, is refused.
- `GameDetail` gains `waitlist: { count, position }`, null when the game isn't full. A viewer gains `change`, and a request row gains `changeUnseen`.
- New error: `SPOTS_TAKEN` (409), a capacity below the confirmed players. `GAME_FULL` is now only the answer to an approval.

## Notifications

`game_changed` goes to everyone with a spot or a request when the time or place changes. `spot_opened` goes to the organizer when a player leaves a full game that has a waitlist. "Got it" also marks the notification as read.
