# Core Loop Design (Plan 09)

**Status:** Approved for planning, 2026-10-05
**Implements:** the product core loop (`docs/product/scope.md`): create game, discover, request a spot, approve or decline, approval confirms the spot.
**Plan:** `docs/engineering/plans/09-core-loop.md`
**Design source:** Claude Design project "Mobile screens SQUAD" (`229378e4-bae8-4173-b6d9-6196c29d342b`), staged at `docs/design/screens/core-loop/` (see its README for the artboard map and agreed deviations).
**Authoritative schema:** `docs/engineering/db-schema-and-backend-design.md` (this spec adds one column and one enum).

## 1. Scope

**In:** browse open upcoming games filtered by sport; game detail for players and organizers; create game; request a spot (with an optional, skippable level prompt); approve, decline, remove (organizer); cancel own request or leave (player); cancel a game (organizer); My games (hosting and playing, upcoming and past); Home dashboard; account sheet (theme, sign out); confirm sheets and toasts; loading, empty and error states.

**Out:** editing a game (added by the [editing and waitlist spec](2026-12-24-edit-game-and-waitlist-design.md)), invite or share links (open question #2 stays open; `games.share_token` stays null), venue pages and venue picking (`games.venue_id` stays null), notifications, search, city, date or skill filters, a note on the request, payments, waitlists (added by the same spec), chat, ratings, OpenAPI generation, `GET /sports`, rate limiting, realtime updates.

## 2. Decisions

| # | Decision | Choice | Source |
|---|---|---|---|
| D1 | Scope | Section 1 above | Founder, 2026-10-02 |
| D2 | Discovery filter | Sport only (All plus 8 sports), soonest first. The [discovery spec](2026-12-23-discovery-and-profile-design.md) adds city, day, time, level, spots left and search | Founder, 2026-10-02 |
| D3 | Full game | New requests blocked; the game shows Full. Replaced by the [editing and waitlist spec](2026-12-24-edit-game-and-waitlist-design.md): a request on a full game joins its waitlist | Founder, 2026-10-02 |
| D4 | Request again | Allowed after the player's own cancel; never after a decline or a removal | Founder, 2026-10-02 and 2026-10-05 |
| D5 | Remove player | The organizer can remove an approved player; removal is final for that game | Founder, 2026-10-02 and 2026-10-05 |
| D6 | Cancel game | Sets `games.status = 'cancelled'` only; participations keep their status as history | Founder, 2026-10-02 |
| D7 | After start | Read only from `starts_at`: no requests, decisions, cancels or game cancel. Hidden from discovery | Founder, 2026-10-02 |
| D8 | Required create fields | Required: sport, title, start date and time, capacity. Optional: end time, location, skill level, notes. Resolves CLAUDE.md open question #3 for this repo; the vault must be synced | Founder, 2026-10-02 |
| D9 | Organizer and capacity | The organizer takes a spot: creating a game also creates the organizer's approved participation; capacity counts the organizer | Founder, 2026-10-05 |
| D10 | Level prompt | If the player has no level for the game's sport, the request flow asks for one with a visible Skip; a chosen level is saved to `client_sport_skills`. Never blocks the request. No note field | Founder, 2026-10-05 (design brief) |
| D11 | Navigation | Two tabs: Home and Games. Account sheet (theme, sign out) from the Home header replaces the global top bar. Pushed screens show a back top bar and no tabs | Founder, 2026-10-05 (design brief). The [venues spec](2026-12-23-venues-design.md) adds a third tab, Venues. The [discovery spec](2026-12-23-discovery-and-profile-design.md) adds Profile, which replaces the account sheet here |
| D12 | Roster visibility | Any signed in user sees the confirmed players' names on a game | Founder, 2026-10-05 (design brief) |
| D13 | Date and time | Native date and time inputs. Times are entered and shown in Baku time (`Asia/Baku`, UTC+4, no DST), 24 hour, "19:30 to 21:00". No overnight games: the end time must be after the start on the same date | Founder, 2026-10-05 (design brief) |
| D14 | Manage requests | Its own screen, opened from the organizer's game detail and from Home | Founder, 2026-10-05 (design brief) |
| D15 | Capacity bounds | 2 to 100 (the organizer fills one spot) | Engineering, 2026-10-05 |
| D16 | Design layer location | Core loop components in `src/components/booking/`, styles in `src/app/(client)/core-loop.css`; canonical `.sq-*` looks only through `src/components/ui/`. Upstreaming to the SQUAD system is a later vault task | Engineering, 2026-10-05 |

## 3. Data model

No new tables. Existing: `games`, `participations`, `client_sport_skills`, `client_profiles`, `profiles`, `sports`.

**Migration 0006 (`participation_cancelled_by`):**

```sql
CREATE TYPE "public"."participation_actor" AS ENUM('player', 'organizer');
ALTER TABLE "participations" ADD COLUMN "cancelled_by" "participation_actor";
UPDATE "participations" SET "cancelled_by" = 'player' WHERE "status" = 'cancelled' AND "cancelled_by" IS NULL;
ALTER TABLE "participations" ADD CONSTRAINT "chk_participations_cancelled_by"
  CHECK (("status" = 'cancelled') = ("cancelled_by" IS NOT NULL));
```

**Invariants:**
- I1: a game always has exactly one participation for its organizer, created in the same transaction as the game, with `status = 'approved'`.
- I2: `cancelled_by` is set if and only if `status = 'cancelled'` (enforced by the CHECK).
- I3: `confirmedCount = count(participations where status = 'approved')`, organizer included; `confirmedCount <= capacity` for every game.
- I4: one participation per (game, player) (existing `uq_participation`).

**Derived values:** `spotsLeft = max(0, capacity - confirmedCount)`; display status = `cancelled` if `games.status = 'cancelled'`, else `full` if `spotsLeft = 0`, else `open`; `started = now >= starts_at`. A player's name is `profiles.display_name ?? profiles.full_name`.

## 4. State machine

| Action | Actor | From | To | Guards (first failure wins) |
|---|---|---|---|---|
| request | signed in player | no row, or `cancelled` with `cancelled_by = 'player'` | `requested` (`cancelled_by` null, `requested_at` now, `decided_at` null) | game exists and not deleted (NOT_FOUND), actor is not the organizer (OWN_GAME), game not cancelled (GAME_CANCELLED), not started (GAME_STARTED), existing row `requested` or `approved` (ALREADY_REQUESTED), existing row `declined` or removed (REQUEST_CLOSED), game full (GAME_FULL) |
| approve | organizer | `requested` | `approved` (`decided_at` now) | NOT_FOUND, actor is organizer (FORBIDDEN), target is not the organizer's own row (OWN_GAME), GAME_CANCELLED, GAME_STARTED, status is `requested` (INVALID_TRANSITION), not full (GAME_FULL) |
| decline | organizer | `requested` | `declined` (`decided_at` now) | as approve, without the full check |
| remove | organizer | `approved` | `cancelled`, `cancelled_by = 'organizer'` | as decline, status must be `approved` |
| cancel | the player | `requested` or `approved` | `cancelled`, `cancelled_by = 'player'` | NOT_FOUND, actor is the player (FORBIDDEN), not the organizer's own row (OWN_GAME), GAME_CANCELLED, GAME_STARTED, status is `requested` or `approved` (INVALID_TRANSITION) |
| cancel game | organizer | `games.status = 'open'` | `games.status = 'cancelled'` | NOT_FOUND, FORBIDDEN, GAME_CANCELLED, GAME_STARTED |

Viewer state shown on the detail page: `organizer`; or for a player, no row (can request, or Full), `requested` (Pending), `approved` (Confirmed), `declined`, `cancelled` by player (can request again), `cancelled` by organizer (Removed). Game cancelled and started override the player's actions.

## 5. API contract (`/api/v1`)

All endpoints require a session (cookie or Bearer). Mutations run the CSRF gate (`assertBrowserMutation`), skipped only for a verified Bearer with no auth cookie. Errors use `{ "error": { "code", "message" } }`.

| Method and path | Who | Input | Success |
|---|---|---|---|
| `GET /games` | signed in | query `sport?`, `cursor?` | 200 `{ items: GameSummary[], nextCursor: string \| null }` |
| `POST /games` | signed in | `CreateGameBody`, optional header `Idempotency-Key` | 201 `{ game: { id } }`; 200 with the same body for a replay |
| `GET /games/:id` | signed in | | 200 `{ game: GameDetail }` |
| `PATCH /games/:id` | organizer | `{ action: "cancel" }` | 200 `{ game: { id, status: "cancelled" } }` |
| `GET /games/:id/participations` | organizer | | 200 `{ requests: RequestRow[] }` |
| `POST /games/:id/participations` | signed in, not the organizer | `{}` | 201 `{ participation: { id, status: "requested" } }` |
| `PATCH /participations/:id` | organizer (`approve`, `decline`, `remove`) or the player (`cancel`) | `{ action }` | 200 `{ participation: { id, status, cancelledBy } }` |
| `GET /me/games` | signed in | query `role` = `hosting` or `playing`, `when` = `upcoming` or `past` | 200 `{ items: GameSummary[] }`, at most 50, no cursor |
| `PUT /me/sport-skills/:sport` | signed in | `{ level }` | 200 `{ skill: { sport, level } }` |

**`Idempotency-Key`:** optional on `POST /games`. It must be a UUID and becomes the game's id. A replay of the organizer's own key answers 200; the body of the replay is not applied. A malformed key, or another organizer's key, answers 400 INVALID_INPUT. Clients must send a fresh UUID (v7 preferred) per game and reuse it only to retry that game.

**Types:**

```ts
type SportKey = "football" | "basketball" | "tennis" | "volleyball" | "padel" | "running" | "gym" | "swimming";
type SkillLevel = "beginner" | "intermediate" | "amateur" | "advanced" | "professional";
type ParticipationStatus = "requested" | "approved" | "declined" | "cancelled";
type Actor = "player" | "organizer";
type Person = { id: string; name: string };
type Viewer = { role: "organizer" | "player"; participationId: string | null; status: ParticipationStatus | null; cancelledBy: Actor | null };
type GameSummary = {
  id: string; sport: SportKey; title: string;
  startsAt: string; endsAt: string | null;          // ISO 8601 UTC
  locationText: string | null; skillLevel: SkillLevel | null;
  capacity: number; confirmedCount: number; spotsLeft: number;
  status: "open" | "full" | "cancelled"; started: boolean;
  organizer: Person; going: Person[];               // first 3 confirmed, organizer first
  viewer: Viewer; pendingCount: number | null;      // pendingCount only for the organizer
};
type GameDetail = GameSummary & { notes: string | null; roster: Person[]; viewerLevel: SkillLevel | null };
type RequestRow = {
  id: string; player: Person; isOrganizer: boolean;
  status: ParticipationStatus; cancelledBy: Actor | null;
  level: SkillLevel | null;                          // the player's level for this game's sport
  requestedAt: string; decidedAt: string | null;
};
type CreateGameBody = {
  sport: SportKey; title: string; startsAt: string; endsAt?: string | null;  // ISO 8601 with offset
  capacity: number; locationText?: string | null; skillLevel?: SkillLevel | null; notes?: string | null;
};
```

**Error codes:**

| Code | HTTP | Message |
|---|---|---|
| INVALID_INPUT | 400 | Check your details and try again. |
| UNAUTHORIZED | 401 | Sign in to continue. |
| CSRF | 403 | Request blocked. |
| FORBIDDEN | 403 | You can't do that for this game. |
| NOT_FOUND | 404 | This game is not available. |
| OWN_GAME | 409 | You're the organizer of this game. |
| GAME_CANCELLED | 409 | This game was cancelled. |
| GAME_STARTED | 409 | This game has started. |
| GAME_FULL | 409 | This game is full. |
| ALREADY_REQUESTED | 409 | You already requested a spot. |
| REQUEST_CLOSED | 409 | You can't request this game again. |
| INVALID_TRANSITION | 409 | That request was already handled. |
| START_IN_PAST | 422 | Start time is in the past. |
| END_BEFORE_START | 422 | End time must be after the start. |
| UNEXPECTED | 500 | Something went wrong. Try again. |

**Paging:** `GET /games` returns 20 per page ordered by `(starts_at, id)`; `cursor` is an opaque base64url string of `startsAtISO|id`.

## 6. Authorization and security

- Every handler resolves the user with `requireUser(req)`; every query filters by that id. RLS stays defense in depth only (it is inert over the Drizzle owner connection).
- Organizer only operations compare `games.organizer_id` to the user. A deleted or missing game is NOT_FOUND. Participation actions load the row, then its game, then authorize.
- Writes (`createGame`, `requestSpot`, `setSportSkill`) call `ensureClientProfile(userId)` first (idempotent), so native clients need no separate bootstrap call. Reads never write.
- Logging in these handlers is only `{ event: "api_error", code, requestId }`; never the raw error, request or body.
- `scripts/check-csrf-guards.mjs` covers POST, PUT, PATCH and DELETE handlers.

## 7. Concurrency and idempotency

`requestSpot`, `actOnParticipation` and `cancelGame` run in one transaction that first locks the game row (`SELECT ... FOR UPDATE`), then counts approved rows and applies the guards. Two approvals racing for the last spot serialize on that lock; the second gets GAME_FULL. `uq_participation` backstops a double tap; a unique violation maps to ALREADY_REQUESTED.

`createGame` is idempotent when the caller sends an `Idempotency-Key`: the key is the game's primary key, so a retry, or a concurrent double submit, finds the first game and creates nothing. The web form makes one key per mounted form and reuses it on every retry. Without the header, each call creates a game.

## 8. Time

Store `timestamptz` (UTC). The API takes and returns ISO 8601 strings. The web form joins its date and time inputs as Baku local time with a fixed `+04:00` offset (Azerbaijan has had no DST since 2016). Display uses `Intl.DateTimeFormat` with `timeZone: "Asia/Baku"`, `en-GB`: short day "Tue 2 Jun", long day "Tuesday, 2 June", time "19:30", range "19:30 to 21:00".

## 9. Screens, routes and data

| Screen | Route | Artboards | Reads (server) | Writes (browser client) |
|---|---|---|---|---|
| Home | `/app` | 11, 12 | `listMyGames` (hosting and playing, upcoming, first 2; Playing lists only requested and approved), `listOpenGames` (first 2) | none |
| Games | `/app/games?sport=` | 13 | `listOpenGames` | none |
| Create game | `/app/games/new` | 33 to 38 | none | `createGame` |
| Game detail | `/app/games/[id]` | 14, 20 to 27, 45 to 48 | `getGameDetail` | `requestSpot`, `setSportSkill`, `act` (cancel), `cancelGame` |
| Manage requests | `/app/games/[id]/requests` | 28 to 32, 47 | `getGameDetail`, `listRequestsForOrganizer` | `act` (approve, decline, remove) |
| My games | `/app/my-games?role=&when=` | 39 to 44 | `listMyGames` | none |

Pages are server components that call `lib/booking` read functions with the session user; mutations go through `src/lib/booking/client.ts` (the browser never imports `lib/db` or `@supabase/*`), then `router.refresh()`. Toasts use the existing `toast()` and `<Toaster/>`.

## 10. Testing

- **Unit (Vitest):** state machine guards, derived status, time formatting and conversion, request schemas, error mapping, the browser client, every route handler with `lib/booking` mocked, and the screen components' state mapping (Testing Library).
- **Integration (local Supabase):** every `lib/booking` function, including the last spot race and re-request after cancel.
- **E2E (Playwright):** two users in two browser contexts run create, request, approve, confirmed; then decline, cancel and remove; axe on each new screen with reduced motion; role based locators only.

## 11. Vault sync owed

Closed 2026-12-23: decisions now live in `docs/product/decisions.md`. The list was: D8 (required fields), D9 (organizer takes a spot), D4 and D5 (removal is final), D10 (skippable level prompt, no note on requests). Also decided during the build: `Idempotency-Key` semantics on create (§5); Playing on Home lists only requested and approved (§9).
