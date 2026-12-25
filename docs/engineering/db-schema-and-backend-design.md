---
title: Database Schema & Backend Design (v1)
type: design-spec
status: draft-for-review
date: 2026-05-29
phase: Phase 1 implementation planning
scope: This repository
tags:
  - sport-app/output
  - sport-app/backend
  - sport-app/schema
---

# Database Schema & Backend Design (v1)

> The data-layer design from 2026-05-29. The SQL in `migrations/` is the source of truth for the schema. Live ERD board: https://miro.com/app/board/uXjVHMLmYbQ=/

## 0. How to read this

This is the **data-layer design** for the SQUAD multi-sport coordination MVP, derived directly from the Phase 1 PRD. It was produced _schema-first_: §1 restates the **already-decided** architecture as confirmed context (not re-opened), and §2–§6 are the new design work — the schema, indexing, authorization/RLS, and API surface that fall out of it.

- **Scope boundary:** implemented in this repository. Schema source of truth = SQL migrations (`migrations/`), per App Foundation — Portable Seams.
- **Status:** draft for review. Field mandatory/optional rules and a few seams remain open (see §8).

## 1. Confirmed architecture context (not re-opened here)

These were settled before this design and are cited, not re-decided:

| Dimension              | Decision                                                                                                                           | Source                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Architecture pattern   | **Modular monolith** — one Next.js app, two route groups (`/app`, `/venue`), one shared backend                                    | Decision Log, Foundation vs Market         |
| Communication          | App-owned **REST** route handlers → `lib/booking` domain module → **Drizzle ORM** → Postgres. No GraphQL/gRPC/event bus (deferred) | Portable Seams §3, §10                     |
| Data pattern           | **CRUD** (no CQRS / Event Sourcing — "don't over-engineer the MVP")                                                                | Portable Seams §11; Database Schema Design |
| Database / Auth / Host | **Supabase Postgres + Supabase Auth + Vercel** (proposed), DB & auth behind seams                                                  | Non-Decisions                              |
| Identity model         | **Shared account + split surface profiles** (chosen this session)                                                                  | §2 below                                   |
| Lookahead              | **Lean + cheap seams** (chosen this session)                                                                                       | §2–§8                                      |

## 2. Entity model

Fourteen tables carry the core of the app, and three more hold the chat of each game (see "Game chat" in §3). Identity uses the shared-account + split-profile model; `sports` and `cities` are lookup tables (not enums) so their sets can grow without a migration; spots-remaining is **derived** (count of `approved` participations), never stored. A person's phone lives in `auth.users` only — it is never mirrored onto `profiles` (privacy; see §3). A venue's phone is in `venues`: the owner publishes it for players to call.

Migration 0015 adds three more for [notifications](specs/2026-12-24-notifications-design.md): `notifications`, `push_subscriptions` and `push_keys`. They are at the end of §3.

**Live diagram (Miro):** https://miro.com/app/board/uXjVHMLmYbQ=/ — the interactive ERD/board version of this schema.

```mermaid
erDiagram
  AUTH_USERS  ||--|| PROFILES : "1:1"
  PROFILES   ||--o| CLIENT_PROFILES : has
  PROFILES   ||--o| VENUE_OWNER_PROFILES : has
  PROFILES   ||--o{ GAMES : organizes
  PROFILES   ||--o{ PARTICIPATIONS : plays
  PROFILES   ||--o{ VENUES : owns
  CLIENT_PROFILES ||--o{ CLIENT_SPORT_SKILLS : "declares level"
  SPORTS     ||--o{ CLIENT_SPORT_SKILLS : ""
  CLIENT_PROFILES ||--o{ CLIENT_SPORTS : "wants to see first"
  SPORTS     ||--o{ CLIENT_SPORTS : ""
  PROFILES   ||--o{ BLOCKS : "blocks, is blocked"
  PROFILES   ||--o{ REPORTS : "reports, is reported"
  SPORTS     ||--o{ GAMES : categorizes
  VENUES     |o--o{ GAMES : "contextualizes (optional)"
  GAMES      ||--o{ GAME_MESSAGES : "is talked about in"
  PROFILES   ||--o{ GAME_MESSAGES : writes
  GAMES      ||--o{ PARTICIPATIONS : has
  VENUES     ||--o{ VENUE_SPORTS : ""
  SPORTS     ||--o{ VENUE_SPORTS : ""
  CITIES     ||--o{ PROFILES : "home city"
  CITIES     ||--o{ GAMES : ""
  CITIES     ||--o{ VENUES : ""
  PROFILES   ||--o{ NOTIFICATIONS : "is told"
  GAMES      ||--o{ NOTIFICATIONS : about
  PROFILES   ||--o{ PUSH_SUBSCRIPTIONS : "gets them on"
```

**Deferred-with-seams (intentionally absent in v1):** teams/groups, a real `bookings`/slots table, ratings/reviews, recurring-game model. Each has a documented seam in the foundation plan; none is modeled now.

## 3. Tables — columns, types, constraints

```sql
-- Enums
CREATE TYPE participation_status AS ENUM ('requested','approved','declined','cancelled');
CREATE TYPE game_status          AS ENUM ('open','cancelled');   -- 'completed' deferred
CREATE TYPE participation_actor  AS ENUM ('player','organizer'); -- who cancelled (migration 0006)
-- Ordered low→high so app code can compute "below required" (advisory only).
CREATE TYPE skill_level          AS ENUM ('beginner','intermediate','amateur','advanced','professional');

-- Reference: cities lookup (like sports — lookup table so it can grow)
CREATE TABLE cities (
  id             smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key            text NOT NULL UNIQUE,        -- 'baku', 'ganja', ...
  name           text NOT NULL,
  display_order  smallint NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true,
  lat            double precision,            -- the centre, where a map starts
  lng            double precision             -- CONSTRAINT cities_point_check: both or neither
);   -- seeded with major Azerbaijani cities via migration

-- Identity (Option B: shared account + split surface profiles)
-- NOTE: phone is NOT here — it lives in auth.users only (privacy; see Auth § below).
CREATE TABLE profiles (
  id            uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     text NOT NULL,
  display_name  text,                         -- optional public handle; falls back to full_name
  avatar_url    text,                         -- unused
  avatar        text,                         -- the SQUAD avatar they picked; null = one is given
  photo_id      uuid,                         -- names their photo's files in storage; null = none
  city_id       smallint REFERENCES cities(id) ON DELETE SET NULL,
  account_type  account_type,                 -- 'player' | 'venue'; null until chosen (see below)
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- Marks "this profile uses the client app". Player vs organizer is a per-GAME
-- role (games.organizer_id / participations.player_id), NOT a per-user flag:
-- any client user can both create and join games. Kept distinct from
-- venue_owner_profiles because /app and /venue are separate surfaces.
CREATE TABLE client_profiles (
  profile_id    uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- The sports a player wants to see first. Private to the player.
CREATE TABLE client_sports (
  profile_id   uuid     NOT NULL REFERENCES client_profiles(profile_id) ON DELETE CASCADE,
  sport_id     smallint NOT NULL REFERENCES sports(id) ON DELETE RESTRICT,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, sport_id)
);
CREATE INDEX client_sports_sport_idx ON client_sports (sport_id);

-- A client's declared level per sport. Advisory: nothing here gates joining a
-- game — the value drives the organizer's "below required" indicator only.
CREATE TABLE client_sport_skills (
  profile_id   uuid     NOT NULL REFERENCES client_profiles(profile_id) ON DELETE CASCADE,
  sport_id     smallint NOT NULL REFERENCES sports(id) ON DELETE RESTRICT,
  skill_level  skill_level NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, sport_id)
);
CREATE INDEX client_sport_skills_sport_idx ON client_sport_skills (sport_id);

CREATE TABLE venue_owner_profiles (
  profile_id     uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  business_name  text NOT NULL,
  contact_phone  text NOT NULL,
  contact_email  text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- Reference
CREATE TABLE sports (
  id             smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key            text NOT NULL UNIQUE,        -- 'football', 'padel', ...
  name           text NOT NULL,
  display_order  smallint NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true
);   -- seeded with the 8 sports via migration

-- Venues (defined before games: games.venue_id references it)
CREATE TABLE venues (
  id            uuid PRIMARY KEY,   -- UUIDv7, generated app-side in lib/venues (see note)
  owner_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name          text NOT NULL,
  city_id       smallint NOT NULL REFERENCES cities(id) ON DELETE RESTRICT,
  address       text NOT NULL,
  phone         text NOT NULL,      -- public: players call it
  description   text,
  price_amount  integer,            -- whole manat, 1 to 10000
  price_unit    price_unit,         -- 'hour' | 'visit'; set only together with the amount
  lat           double precision,   -- the exact spot, for the map; null = not set
  lng           double precision,   -- CONSTRAINT venues_point_check: both or neither
  google_place_id text,             -- the place on Google Maps it was picked as; kept for good
  google_spot_at  timestamptz,      -- when Google gave lat and lng, kept 30 days; null = a person's
  photo_id      uuid,               -- names the cover photo's files in storage; null = none
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,        -- a removed listing keeps its row: games still point to it
  CONSTRAINT venues_price_check CHECK ((price_amount IS NULL) = (price_unit IS NULL)
    AND (price_amount IS NULL OR price_amount BETWEEN 1 AND 10000))
);

-- Core coordination loop
CREATE TABLE games (
  id            uuid PRIMARY KEY,   -- UUIDv7, generated app-side in lib/booking (see note)
  organizer_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  sport_id      smallint NOT NULL REFERENCES sports(id) ON DELETE RESTRICT,
  venue_id      uuid REFERENCES venues(id) ON DELETE SET NULL,   -- optional context
  title         text NOT NULL,
  starts_at     timestamptz NOT NULL,
  skill_level   skill_level,                  -- null = all levels; minimum semantics (advisory)
  ends_at       timestamptz,                  -- optional; CONSTRAINT chk_games_ends_after_starts
  city_id       smallint REFERENCES cities(id) ON DELETE SET NULL,
  capacity      smallint NOT NULL CHECK (capacity > 0),
  location_text text,                          -- nullable in v1 (validation later)
  lat           double precision,              -- the spot of location_text; CONSTRAINT games_point_check
  lng           double precision,
  google_place_id text,                        -- as on venues, from the same place as the spot
  google_spot_at  timestamptz,
  notes         text,
  status        game_status NOT NULL DEFAULT 'open',
  share_token   text,                          -- ★ invite/share seam
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,                   -- ★ soft delete
  CONSTRAINT chk_games_ends_after_starts CHECK (ends_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE participations (
  id            uuid PRIMARY KEY,   -- UUIDv7, generated app-side in lib/booking (see note)
  game_id       uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status        participation_status NOT NULL DEFAULT 'requested',
  requested_at  timestamptz NOT NULL DEFAULT now(),
  decided_at    timestamptz,
  cancelled_by  participation_actor,          -- set only when status = 'cancelled'
  note          text,                         -- optional, from the player to the organizer; a new request replaces it
  changed_from  jsonb,                        -- the time and place the player last knew, until they see a change; null = nothing new
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_participations_cancelled_by
    CHECK ((status = 'cancelled') = (cancelled_by IS NOT NULL)),
  CONSTRAINT chk_participations_note CHECK (char_length(note) BETWEEN 1 AND 200),
  CONSTRAINT uq_participation UNIQUE (game_id, player_id)   -- ★ one request per player
);

CREATE TABLE venue_sports (
  venue_id  uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  sport_id  smallint NOT NULL REFERENCES sports(id) ON DELETE RESTRICT,
  PRIMARY KEY (venue_id, sport_id)
);

-- Account safety (migration 0018). profiles also has deleted_at: a deleted account.
CREATE TYPE report_reason AS ENUM ('harassment', 'unsafe', 'fake', 'spam', 'other');

CREATE TABLE blocks (
  blocker_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  blocked_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT chk_blocks_not_self CHECK (blocker_id <> blocked_id)
);

CREATE TABLE reports (
  id            uuid PRIMARY KEY,
  reporter_id   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reported_id   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  game_id       uuid REFERENCES games(id) ON DELETE SET NULL,
  message_id    uuid,    -- a chat message, with its text as it was then
  message_text  text,
  reason        report_reason NOT NULL,
  details       text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_reports_not_self CHECK (reporter_id <> reported_id),
  CONSTRAINT chk_reports_message CHECK ((message_id IS NULL) = (message_text IS NULL))
);

CREATE TABLE attempt_limits (    -- how often something was tried, see lib/auth/limits.ts
  key        text PRIMARY KEY,   -- what, and a hash of who
  tries      integer NOT NULL,
  resets_at  timestamptz NOT NULL
);
```

```sql
-- Notifications (migration 0015). One row for each thing a person was told.
CREATE TABLE notifications (
  id            uuid PRIMARY KEY,
  profile_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,  -- who is told
  kind          text NOT NULL,                -- no enum: a new kind needs no migration
  game_id       uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  actor_id      uuid REFERENCES profiles(id) ON DELETE SET NULL,          -- who did it
  key           text NOT NULL,                -- the same thing again updates the same row
  created_at    timestamptz NOT NULL DEFAULT now(),
  read_at       timestamptz,
  pushed_at     timestamptz,                  -- empty = still to be sent to the phone
  CONSTRAINT uq_notification UNIQUE (profile_id, key)
);

-- The browsers that get them on the phone.
CREATE TABLE push_subscriptions (
  endpoint      text PRIMARY KEY,
  profile_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  p256dh        text NOT NULL,
  auth          text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- The server's own key pair for signing them. One row, made on first use.
CREATE TABLE push_keys (
  id            smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  public_key    text NOT NULL,
  private_key   text NOT NULL,
  subject       text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
```

**Confirmed decisions:** `games.organizer_id` is `ON DELETE CASCADE`, but nothing in the app deletes a profile row, see "Deleting an account" below; `location_text` is nullable for v1. **UUID PKs are UUIDv7 generated in `lib/booking`** (time-ordered — avoids the random-v4 B-tree index fragmentation flagged in Database Schema Design), so PK columns carry **no** `gen_random_uuid()` default and the app always supplies the id. One exception: a game or venue created with an `Idempotency-Key` header takes that UUID as its id (§6).

**Account type.** An account is a player or a venue, never both, and `profiles.account_type` is the one source of truth. `claimAccountType` in `src/lib/auth/account.ts` is the only app code that sets it, with an update that applies only while it is null. The first `/app` visit or core-loop write makes a player; saving venue setup makes a venue. Only the founder can switch it, with `scripts/set-account-type.mjs`. Details: [venues spec](specs/2026-12-23-venues-design.md), section 3.

**Deleting an account** keeps the `profiles` row, named "Deleted account" and with `deleted_at` set, so that past games stay whole for the others. Everything personal on it is cleared, and Supabase's soft delete closes the sign-in and frees the email. `deleteAccount` in `src/lib/account/delete.ts` does it, through the same functions as cancelling a game or leaving one. A session that is still open is refused by `getAccountType` and the page guards. Details: [account safety spec](specs/2026-12-24-account-safety-design.md).

**A venue on a game.** `location_text` always holds the venue's name and address from when the game was created. Reads show the venue's current details while it is listed, and the saved text once it is removed.

**Game chat (migration 0016).** `game_messages` holds the messages, `game_chats` one counter for each chat, and `game_chat_reads` how far each person has read. The counter numbers every change to a chat, and raising it locks that chat until the transaction ends. So changes commit in the order of their numbers, and an open chat can ask for everything after number N without missing one. `seq` is a message's place in the chat. `change` is the last thing that happened to it: it was added, or removed. A removed message keeps its text for reports, and nothing serves it again. A reader does not get what someone they blocked wrote, except the organizer of the game. Details: [chat spec](specs/2026-12-24-game-chat-design.md).

## 4. Indexing strategy

Driven by the real query patterns, not speculative:

| Index                                                                   | Serves                                                      |
| ----------------------------------------------------------------------- | ----------------------------------------------------------- |
| `games(sport_id, starts_at)`                                            | Browse by sport, time-sorted (player's primary query)       |
| `games(city_id, starts_at) WHERE deleted_at IS NULL` (partial)          | City-based discovery feed                                   |
| `games(starts_at) WHERE status='open' AND deleted_at IS NULL` (partial) | "Upcoming open games" feed                                  |
| `games(organizer_id) WHERE deleted_at IS NULL` (partial)                | Organizer dashboard                                         |
| `games(venue_id) WHERE venue_id IS NOT NULL` (partial)                  | A venue's games                                             |
| `participations(game_id, status)`                                       | Request management; counting `approved` for spots-remaining |
| `participations(player_id)`                                             | Player's "my requests/games"                                |
| `UNIQUE(game_id, player_id)`                                            | Idempotent join + game-prefix scans                         |
| `UNIQUE(games.share_token) WHERE share_token IS NOT NULL` (partial)     | Invite-link resolution                                      |
| `venues(owner_id) WHERE deleted_at IS NULL` (partial)                   | Venue-owner dashboard                                       |
| `venues(name COLLATE "az-x-icu", id) WHERE deleted_at IS NULL` (partial) | The venue list, A to Z in Azerbaijani order                 |
| `venues(city_id) WHERE deleted_at IS NULL` (partial)                    | Venues in a city                                            |
| `venue_sports(sport_id)`                                                | "Venues supporting sport X"                                 |
| `UNIQUE(game_messages.game_id, seq)`                                    | A chat's messages in order, and its unread count            |
| `UNIQUE(game_messages.game_id, change)`                                 | What changed in a chat since a number                       |
| `game_messages(author_id)` · `game_chat_reads(profile_id)`              | Deleting an account                                         |
| `client_sport_skills(sport_id)`                                         | "All players with a level for sport X"                      |

For notifications (migration 0015):

| Index                                                               | Serves                                      |
| ------------------------------------------------------------------- | ------------------------------------------- |
| `notifications(profile_id, created_at)`                             | A person's list, newest first               |
| `notifications(profile_id) WHERE read_at IS NULL` (partial)         | The count on the bell                       |
| `notifications(created_at) WHERE pushed_at IS NULL` (partial)       | What is still to be sent                    |
| `notifications(game_id)` · `notifications(actor_id)` (partial)      | Deleting a game or an account               |
| `push_subscriptions(profile_id, created_at)`                        | A person's devices, and dropping the oldest |

The filters added in Plan 11 needed no new index. The numbers are in the [discovery spec](specs/2026-12-23-discovery-and-profile-design.md), under Schema.

Primary keys are auto-indexed; FK columns that aren't already index-leading get their own index above.

## 5. Authorization & RLS (defense in depth)

**Authorization is enforced in the app layer; RLS is not a backstop on the `/api/v1` path.** The app `lib/booking` module + route guards (`getCurrentUser`/`requireUser` + explicit ownership checks) are the **sole real authorization guard** for `/api/v1`. RLS backstops only the **PostgREST / Data-API / Storage / Realtime** path — it is **inert over the Drizzle/postgres-js owner connection** used by `/api/v1`: `lib/db/client.ts` connects as the owning `postgres` role (which bypasses RLS unless `FORCE ROW LEVEL SECURITY` is set — migrations only `ENABLE`), and even ignoring ownership, `auth.uid()` reads `request.jwt.claims`, a GUC the postgres-js session never sets (→ `NULL`). So there is **no** "RLS holds even if app code has a bug" on this path: a missing ownership check is an open door. The executable proof is `src/lib/db/rls.integration.test.ts` — policies bite only inside the `asUser` transaction that sets `role` + `request.jwt.claims`; plain Drizzle writes bypass them. `auth.uid()` = `profiles.id` (used by the policies that _do_ run, i.e. the Data-API path). Keep RLS enabled as cheap insurance against an accidental Data-API exposure only — do **not** make it load-bearing (making it real needs a non-owner `authenticated` role + per-txn `SET LOCAL request.jwt.claims`, which would couple the portable DB seam to Supabase's `auth.uid()` convention — a deliberate non-goal in v1).

**No direct writes (migration 0007).** `anon` and `authenticated` hold no INSERT, UPDATE, DELETE or TRUNCATE on any table in `public`, and later tables start without them (default privileges). Before this, a signed-in player could call the Data API and set their own request to `approved`, because `part_update` lets a player edit their own row and RLS cannot check which status change is allowed. All writes go through `/api/v1`. The write policies below stay as a second layer; never grant writes to these roles without first moving the transition rules into the database. Proof: `src/lib/db/rls.integration.test.ts`.

**Who can read a profile (migration 0010).** Both roles keep SELECT on every table, narrowed by the policies below, except on `profiles`. There they may read every column but `city_id`: a player's home city is shown only to that player, and a policy hides rows, not columns. The table-wide SELECT had to go for this, because Postgres ignores a column REVOKE while it exists. The other columns are granted by name, so a column added later is hidden until its migration grants it. Never grant SELECT on all of `profiles`, or on all tables, to these roles again. The app reads as the owner and needs none of these grants.

**Closed to both roles (migration 0015).** `notifications`, `push_subscriptions` and `push_keys` have RLS on, no policy, and no grant at all, SELECT included. `push_keys` holds a private key. Only the app reads them, and it shows a list to its owner alone.

### AuthZ matrix

This is who may do what. Create and Update happen only through `/api/v1`; the write policies are not reachable without a new grant.

| Resource                      | Read                                                 | Create                                              | Update                                            |
| ----------------------------- | ---------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| profiles                      | authenticated, all but `city_id`; self: all          | trigger (on signup)                                 | self                                              |
| client / venue_owner profiles | self                                                 | self                                                | self                                              |
| client_sports                 | self                                                 | self                                                | self                                              |
| client_sport_skills           | authenticated (organizers need requesters' levels)   | self                                                | self                                              |
| sports                        | authenticated                                        | — seeded                                            | — service-role                                    |
| cities                        | authenticated                                        | — seeded                                            | — service-role                                    |
| games                         | authenticated non-deleted; organizer sees own always | any client (has `client_profiles`)                  | owning organizer                                  |
| participations                | the player **or** the game's organizer               | any client (has `client_profiles`), on an open game | organizer (approve/decline) · player (cancel own) |
| venues                        | public non-deleted                                   | venue owner                                         | owner                                             |
| game chat (three tables)      | organizer and confirmed players; no Data API access  | organizer and confirmed players, until it closes    | remove: author, or the game's organizer           |
| venue_sports                  | public                                               | venue owner                                         | venue owner                                       |
| blocks                        | the blocker                                          | any client                                          | the blocker (removes it)                          |
| reports                       | nobody (founder's script)                            | any client                                          | nobody                                            |
| attempt_limits                | nobody                                               | the server                                          | the server                                        |

**The organizer holds a participation.** `createGame` writes the game and the organizer's own `approved` participation in one transaction. The organizer therefore takes a spot: capacity and the confirmed count include them. Their row cannot be approved, declined, removed or cancelled.

### Enable RLS + policies (all 10 tables)

RLS is enabled on **every** table — a table with RLS on and _no_ policy denies all access, so each one gets explicit policies. All policies use `TO authenticated` and wrap helper calls as `(select auth.uid())`, so they run **once per query, not per row** (Supabase advisor `0003_auth_rls_initplan`).

```sql
-- profiles — created by trigger (below); self-update; every row readable to all signed-in users.
-- Not every column: city_id is private, so migration 0010 grants SELECT on the others by name
-- (see "Who can read a profile" above). A new column is hidden until a migration grants it.
-- NOTE: phone is NOT on profiles — it lives in auth.users only (privacy; native Supabase Auth phone OTP).
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_select ON profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY profiles_update ON profiles FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);
-- no INSERT policy: rows are created by the handle_new_user trigger, not by clients

-- client_profiles / venue_owner_profiles — fully self-only (a SELECT policy is REQUIRED for UPDATE to work)
ALTER TABLE client_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY client_self ON client_profiles FOR ALL TO authenticated
  USING ((select auth.uid()) = profile_id) WITH CHECK ((select auth.uid()) = profile_id);
ALTER TABLE venue_owner_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY venue_owner_self ON venue_owner_profiles FOR ALL TO authenticated
  USING ((select auth.uid()) = profile_id) WITH CHECK ((select auth.uid()) = profile_id);

-- client_sports — self only, and no write policy
ALTER TABLE client_sports ENABLE ROW LEVEL SECURITY;
CREATE POLICY cs_select ON client_sports FOR SELECT TO authenticated
  USING ((select auth.uid()) = profile_id);

-- client_sport_skills — readable by all authenticated (organizers need requesters' levels); writable by self
ALTER TABLE client_sport_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY csk_select ON client_sport_skills FOR SELECT TO authenticated USING (true);
CREATE POLICY csk_write ON client_sport_skills FOR ALL TO authenticated
  USING ((select auth.uid()) = profile_id) WITH CHECK ((select auth.uid()) = profile_id);

-- sports + cities — public reference; writes are service-role only (no write policy → denied)
ALTER TABLE sports ENABLE ROW LEVEL SECURITY;
CREATE POLICY sports_read ON sports FOR SELECT TO authenticated USING (true);
ALTER TABLE cities ENABLE ROW LEVEL SECURITY;
CREATE POLICY cities_read ON cities FOR SELECT TO authenticated USING (true);

-- venue_sports — public reference; writes by venue owner
ALTER TABLE venue_sports ENABLE ROW LEVEL SECURITY;
CREATE POLICY vsports_read ON venue_sports FOR SELECT TO authenticated USING (true);
CREATE POLICY vsports_write ON venue_sports FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM venues v WHERE v.id = venue_id AND v.owner_id = (select auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM venues v WHERE v.id = venue_id AND v.owner_id = (select auth.uid())));

-- games
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
CREATE POLICY games_select ON games FOR SELECT TO authenticated
  USING (deleted_at IS NULL OR organizer_id = (select auth.uid()));
CREATE POLICY games_insert ON games FOR INSERT TO authenticated
  WITH CHECK (organizer_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM client_profiles c WHERE c.profile_id = (select auth.uid())));
CREATE POLICY games_update ON games FOR UPDATE TO authenticated
  USING (organizer_id = (select auth.uid())) WITH CHECK (organizer_id = (select auth.uid()));

-- participations — UPDATE carries BOTH using + with check (without with check, a row could be reassigned)
ALTER TABLE participations ENABLE ROW LEVEL SECURITY;
CREATE POLICY part_select ON participations FOR SELECT TO authenticated
  USING (player_id = (select auth.uid())
    OR EXISTS (SELECT 1 FROM games g WHERE g.id = game_id AND g.organizer_id = (select auth.uid())));
CREATE POLICY part_insert ON participations FOR INSERT TO authenticated
  WITH CHECK (player_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM client_profiles c WHERE c.profile_id = (select auth.uid()))
    AND EXISTS (SELECT 1 FROM games g WHERE g.id = game_id AND g.status='open' AND g.deleted_at IS NULL));
CREATE POLICY part_update ON participations FOR UPDATE TO authenticated
  USING (player_id = (select auth.uid())
    OR EXISTS (SELECT 1 FROM games g WHERE g.id = game_id AND g.organizer_id = (select auth.uid())))
  WITH CHECK (player_id = (select auth.uid())
    OR EXISTS (SELECT 1 FROM games g WHERE g.id = game_id AND g.organizer_id = (select auth.uid())));

-- venues
ALTER TABLE venues ENABLE ROW LEVEL SECURITY;
CREATE POLICY venues_select ON venues FOR SELECT TO authenticated
  USING (deleted_at IS NULL OR owner_id = (select auth.uid()));
CREATE POLICY venues_write ON venues FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()))
  WITH CHECK (owner_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM venue_owner_profiles v WHERE v.profile_id = (select auth.uid())));
```

**Profile creation — a trigger, not a client INSERT** (the canonical Supabase pattern; keeps creation off the client and lets `profiles` have no INSERT policy):

```sql
CREATE FUNCTION private.handle_new_user() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, display_name)
  VALUES (NEW.id,
          COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
          NULLIF(NEW.raw_user_meta_data ->> 'display_name', ''));
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();
```

The function lives in a **private (non-API-exposed) schema** — `SECURITY DEFINER` must never sit in an exposed schema. The columns these policies filter on (`organizer_id`, `player_id`, `owner_id`, `venue_id`) are all indexed in §4, per Supabase's RLS-performance guidance. **Scale seam:** if the `participations` per-row `EXISTS(… games …)` join ever gets hot, replace it with a `private.is_game_organizer(game_id)` `SECURITY DEFINER` helper — deferred (YAGNI) at v1's organizer-driven volume.

### Enforced in the app layer (not RLS)

- **Capacity** — a request and an approval both need `approved_count < capacity`. `lib/booking` locks the game row (`SELECT … FOR UPDATE`) before it counts, so two approvals cannot both take the last spot. **No Redis lock** (see Double-Booking Prevention).
- **Status state machine** — `requested → approved|declined` (organizer); `requested|approved → cancelled` by the player (`cancelled_by = 'player'`); `approved → cancelled` by the organizer (remove, `cancelled_by = 'organizer'`). A player who cancelled can request again (`cancelled → requested`); a declined or removed player cannot. Nothing changes once the game has started or is cancelled. RLS grants coarse row access; transition validity is server-authoritative in code.

## 6. API surface & versioning

**Style:** app-owned REST route handlers (`app/api/v1/...`) → `lib/booking` → Drizzle. Supabase PostgREST is **not** exposed directly (keeps the DB seam swappable). JSON/HTTPS; Supabase JWT (SSR cookie / Bearer).

**Versioning:** **URI versioning (`/api/v1`).** Whole-surface version; additive changes stay in v1, breaking changes → v2 with a `Sunset` deprecation window. Contract generated as **OpenAPI from Zod** (one source for validation + typed client). OpenAPI generation is not built yet.

| Method + path                                        | Purpose                                                  | Guard              | Status                                        |
| ---------------------------------------------------- | -------------------------------------------------------- | ------------------ | --------------------------------------------- |
| `GET /me`                                            | User, account type and venue details                     | self               | shipped; `PATCH /me` not built                |
| `POST /me/venue-profile`                             | Venue setup: the account becomes a venue                 | undecided or venue | shipped                                       |
| `GET /cities`                                        | Reference list                                           | any auth           | shipped                                       |
| `GET /sports`                                        | Reference list                                           | any                | not built                                     |
| `GET /games`                                         | Browse, filter and search open upcoming games            | any auth           | shipped; filters below                        |
| `GET /games/counts`                                  | How many games the same filters leave, in all and by day | any auth           | shipped                                       |
| `GET /games/map`                                     | Every game the same filters leave that has a spot        | any auth           | shipped                                       |
| `POST /games`                                        | Create game                                              | organizer          | shipped                                       |
| `GET /games/:id`                                     | Detail + venue context + spots-remaining + viewer status | client             | shipped                                       |
| `PATCH /games/:id`                                   | Edit / cancel                                            | owning organizer   | shipped: `{action: cancel}` or `{action: edit, ...}` |
| `GET /games/:id/participations`                      | Requests for a game                                      | owning organizer   | shipped                                       |
| `POST /games/:id/participations`                     | Request a spot, optional `{note}` (idempotent → 409 on dup) | player             | shipped                                       |
| `PATCH /participations/:id`                          | `{action: approve\|decline\|remove\|cancel}`, or `{action: seen, changedAt}` | organizer / player | shipped                                       |
| `GET /games/:id/messages`                            | Latest messages, `?before=` older, `?since=` changes     | in the chat        | shipped                                       |
| `POST /games/:id/messages`                           | Send; an `Idempotency-Key` becomes the message's id      | in the chat        | shipped                                       |
| `PUT /games/:id/messages/read`                       | `{seq}`: read up to this message                         | in the chat        | shipped                                       |
| `DELETE /messages/:id`                               | Remove a message                                         | author, organizer  | shipped                                       |
| `GET /me/games` · `GET /me/participations`           | Dashboards                                               | self               | `/me/games` shipped; `/me/participations` not |
| `GET /me/profile`                                    | Own name, email, city, sports, levels and stats          | self, not a venue  | shipped                                       |
| `PATCH /me/profile`                                  | Change own name, city, sports or avatar; what is left out stays | self, not a venue  | shipped                                       |
| `PUT` · `DELETE /me/photo`                           | Replace or remove one's photo. The body is the photo     | self, not a venue  | shipped                                       |
| `GET /players/:id/photo`                             | A player's photo as WebP, `size=small` or `large`        | any auth           | shipped                                       |
| `GET /me/starting-city`                              | City a typed place starts with, see below                | self               | shipped                                       |
| `PUT /me/sport-skills/:sport`                        | Save own level for a sport                               | self               | shipped                                       |
| `GET /venues`                                        | Browse, filter, search and sort live venues              | any auth           | shipped; filters below                        |
| `GET /venues/count`                                  | How many venues the same filters leave                   | any auth           | shipped                                       |
| `GET /venues/map`                                    | Every venue the same filters leave that has a spot       | any auth           | shipped                                       |
| `GET /venues/:id`                                    | One live venue                                           | any auth           | shipped                                       |
| `POST /venues`                                       | Publish a listing, at most 10 per owner                  | venue              | shipped                                       |
| `PUT /venues/:id` · `DELETE /venues/:id`             | Replace or remove a listing                              | its owner          | shipped                                       |
| `GET /venues/:id/photo`                              | The cover photo as WebP, `size=card` or `page`           | any auth           | shipped                                       |
| `PUT` · `DELETE /venues/:id/photo`                   | Replace or remove it. The body is the photo              | its owner          | shipped                                       |
| `PUT /me/password`                                   | Change the password, with the current one                | self               | shipped                                       |
| `POST /me/email` · `PUT /me/email`                   | Send a code to a new email, then confirm it              | self               | shipped                                       |
| `POST /me/deletion`                                  | Delete the account, with the password                    | self               | shipped                                       |
| `GET /me/blocks`                                     | The people one has blocked                               | self               | shipped                                       |
| `PUT /me/blocks/:id` · `DELETE /me/blocks/:id`       | Block or unblock a player                                | self               | shipped                                       |
| `POST /reports`                                      | Report a player                                          | any client         | shipped                                       |
| `GET /places`                                        | Places and addresses on Google Maps for a typed text     | any auth, limited  | shipped; needs Google's keys                  |
| `GET /places/:id`                                    | One of them: street, spot and city                       | any auth, limited  | shipped; needs Google's keys                  |
| `GET /me/venues`                                     | Venue-owner dashboard                                    | venue              | shipped                                       |
| `GET /invites/:id`                                   | What an invite link shows a stranger                     | public             | shipped                                       |
| `GET /me/notifications`                              | Own latest 50, and how many are unread                   | self               | shipped                                       |
| `PATCH /me/notifications`                            | Mark one as read, or all up to a time                    | self               | shipped                                       |
| `PUT /me/push-key` · `PUT /me/push-subscription`     | Get notifications on this browser                        | self               | shipped                                       |

The auth endpoints under `/api/v1/auth` are also live, the public `forgot`, `reset/code` and `reset` for a forgotten password among them; this table does not list them. `POST /api/jobs/reminders` and `POST /api/jobs/places` are outside `/api/v1`: a scheduler calls them, see the [notifications spec](specs/2026-12-24-notifications-design.md) and the [place search spec](specs/2026-12-24-place-search-design.md).

**Filters.** All are optional and combine with "and". A malformed value is `INVALID_INPUT`. The [discovery spec](specs/2026-12-23-discovery-and-profile-design.md) has the rules.

- `GET /games` and `GET /games/counts`: `sport`, `venue` (id), `city` (key), `day` (a Baku date, YYYY-MM-DD), `time` (`morning`, `afternoon`, `evening`, `night`), `level`, `spots=1` (has spots left), `q`. `time` and `level` take several values separated by commas, combined with "or".
- `GET /venues` and `GET /venues/count`: `sport`, `city`, `q`, `unit` (`hour` or `visit`), `maxPrice` (5 to 150 in steps of 5; below 150 it needs `unit`, and 150 means any price), `games=1` (has upcoming games).
- The two lists also take `limit` (1 to 20, 20 by default) and `cursor`. `GET /venues` takes `sort` (`name` or `price`), and refuses a cursor from the other order.
- `GET /games/counts` returns `{total, days}`, with `days` holding the next 14 Baku days. `total` follows `day`, and `days` doesn't. `GET /venues/count` returns `{total}`.
- `GET /games/map` and `GET /venues/map` take the same filters and return `{items}`, at most 300, without a cursor.

**`GET /me/starting-city`** returns `{city}`: the profile's city, or else the city of the organizer's last created game that had one, or null.

**`city` on `POST /games`** is a city key, for a typed place (`locationText`) only. With a `venueId`, without a place, or unknown, it is `INVALID_INPUT`. A returned game has `city`: the listed venue's current one, or the one saved with the game.

**`point`** is `{lat, lng}` or null: the exact spot of a venue or a game, and `center` that of a city. `POST /games` takes it for a typed place only. The [maps spec](specs/2026-12-24-maps-design.md) has the rules.

**`googlePlace`** is `{id, ownSpot}` or null: the place on Google Maps that a venue or a typed place was picked as, and whether a person moved its pin. It goes with `point`. The [place search spec](specs/2026-12-24-place-search-design.md) has the rules.

**`GET /me/games`** takes `role=hosting|playing` and `when=upcoming|past`. It returns at most 50 games and has no cursor. `playing` leaves out the viewer's own games.

**`Idempotency-Key` on `POST /games` and `POST /venues`** (shipped). `POST /venues` follows the same rules, for the owner's own venues:

- Optional header. It must be a UUID, and it becomes the game's id.
- A new game answers 201. A replay of the organizer's own key answers 200 with the same id; the body of the replay is not applied.
- A malformed key, or a key that is another organizer's game id, answers 400 `INVALID_INPUT`.
- Clients must send a fresh UUID (v7 preferred) per game and reuse it only to retry that game.

**Conventions:** action-based participation PATCH (state machine stays server-side) · error envelope `{error:{code,message,details?}}` with standard HTTP codes (`409` duplicate request, `422` semantic) · cursor/keyset pagination on `(starts_at, id)` · Zod validation at every boundary · optional `Idempotency-Key` header on creates (shipped) · rate-limiting documented as a deferred seam.

## 7. Security — defense in depth

Outside-in; infra layers reuse the foundation plan, data layers come from this design:

1. **Transport / network** — SSL enforced, CORS allow-list, security headers (Portable Seams §6)
2. **AuthN** — Supabase Auth (JWT) behind the `AuthProvider` seam
3. **AuthZ layer 1** — route-group surface guard + `lib/booking` domain rules (ownership, transitions, capacity)
4. **AuthZ layer 2** — the RLS policies in §5
5. **Data integrity** — FK constraints, CHECKs, `UNIQUE(game_id, player_id)`, enums, surrogate UUID keys
6. **Secrets** — service-role key server-only, anon key client-side, scoped CI tokens, secret scanning (Portable Seams §7)

## 8. Decisions locked here · open seams

**Locked this session:** identity = shared account + split profiles (B); lean + cheap seams; `sports` as a lookup table; derived spots-remaining; UUIDv7 PKs, app-generated (`smallint` for sports); `games.organizer_id` CASCADE; nullable `location_text`; URI API versioning; action-based participation transitions; app-layer capacity/state-machine with RLS as defense-in-depth.

**Locked (schema v2 — 2026-06-03):** `profiles.full_name` NOT NULL (populated by trigger from signup metadata); `profiles.display_name` nullable (optional public handle, app falls back to `full_name`); phone lives in `auth.users` only (native Supabase Auth phone OTP — never mirrored to `profiles`); `cities` lookup table (mirrors `sports` pattern, seeded with major Azerbaijani cities); `profiles.city_id` + `games.city_id` (FK to `cities`); `skill_level` enum (5-tier ordered: `beginner < intermediate < amateur < advanced < professional`); `client_sport_skills` per-sport skill declaration (advisory only — nothing in the schema gates joining; the organizer decides); `games.skill_level` nullable (null = all levels, minimum semantics); `games.ends_at` nullable with CHECK `ends_at > starts_at`.

**Open / deferred (with seams):**

- Mandatory-vs-optional field rules: for venue listings the founder answered on 2026-12-23, see the [venues spec](specs/2026-12-23-venues-design.md). For games the founder answered on 2026-10-02: sport, title, start and capacity are required, the rest optional.
- Revocable invite links. The [invite link](specs/2026-12-24-invite-link-and-sports-design.md) uses the game id; `games.share_token` is reserved and unused.
- Cross-surface account behavior: since 2026-12-23 an account is either a player or a venue, never both. Linking the two is left for later.
- Capacity counter optimization (maintained count vs. live `count(*)`) — only if profiling demands it.
- Rate limiting in general (guesses at a password or code, the emails sent and reports are limited, see `src/lib/auth/limits.ts`), real venue→game booking, payments, ratings, teams — deferred-with-seams per the foundation plan.

## 9. Supabase implementation notes (from skill review)

Hardening applied after a `supabase`-skill review, verified against current docs (RLS guide; advisor `0003_auth_rls_initplan`):

- **RLS performance:** every policy wraps helpers as `(select auth.uid())` (once-per-query, not per-row) and filters on indexed columns (§4). Run `supabase db advisors` / MCP `get_advisors` after writing the migration to catch initplan, unindexed-FK, and RLS-disabled regressions.
- **Migration ownership:** Drizzle Kit authors and applies the SQL migrations (source of truth); the Supabase CLI is used only for the local stack and `db advisors` — **not** for schema authorship. No double-management.
- **Data API:** the app reaches Postgres server-side through Drizzle, so RLS is defense-in-depth. If any client uses the Supabase Data API directly, ensure the table is exposed _and_ RLS is on. Direct writes are revoked (§5). Keep the `service_role`/secret key server-only; use the **publishable** key (not the legacy `anon` key) in client code.
- **No `user_metadata` in authorization:** capability checks read `client_profiles` / `venue_owner_profiles`, never the user-editable JWT `user_metadata`. If capabilities ever move into the JWT for speed, use `raw_app_meta_data`.

## Related

- [Schema board (Miro)](https://miro.com/app/board/uXjVHMLmYbQ=/) — interactive ERD / board version of this schema
- Phase 1 PRD — product scope this schema serves
- Database Schema Design — principles applied here
- Double-Booking Prevention — capacity/concurrency seam
- Booking Platform Architecture — system topology above this schema
- App Foundation — Portable Seams — infra, seams, security baseline
- Decision Log · Non-Decisions
