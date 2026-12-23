# Plan 10: Venues Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Venue owners list their venues, and players find one and create a game there.

**Architecture:** An account is a player or a venue, stored in `profiles.account_type` and claimed once by a conditional update in `src/lib/auth/account.ts`. Venue logic lives in `src/lib/venues/`, built like `src/lib/booking/`: server pages read through it, `/api/v1` exposes it, and the browser writes through `venuesClient`. `lib/booking` learns to attach a venue to a game.

**Tech Stack:** Next.js 16.4 (App Router), React 19, TypeScript, Drizzle 0.45 on Supabase Postgres 17, Zod 4, the SQUAD design layer, Vitest 4 + Testing Library, Playwright + axe, pnpm.

**Spec:** [2026-12-23-venues-design.md](../specs/2026-12-23-venues-design.md). **Screens and exact copy:** [docs/design/screens/venues/](../../design/screens/venues/README.md).

## How this ships

**Build in the order of the [tickets](10-venues-tickets/README.md), not of the tasks below.** Each ticket is a slice that can be tried on its own and names the parts of these tasks it needs.

One branch, `feat/venues`, and one pull request once every task is done. Both sides go public together (V1), and routing already depends on the owner screens after ticket 01. The founder can open demo venues locally after ticket 02, and use the whole player side after ticket 04.

Merging migrates and deploys staging and runs the e2e tests there. Production waits for the founder's approval. Before that approval: real venues, their label, the handover script and the contact address (spec section 1).

## Global Constraints

- The "Own or run a venue?" button stays on `/intent`.
- Demo venues reach local and staging only. No script can write them to production.
- Every guarded handler starts with `await requireUser(req)`. Every mutation then calls `assertBrowserMutation(req, mutationContext(req))`. Errors go through `toApiErrorResponse`. GET handlers never write. Never log an error, request or body.
- Ownership is part of the query (`owner_id = :user`). Row level security does nothing over the Drizzle connection.
- `process.env` is read only in `src/lib/config/`. No new app variables. Scripts read their own environment, as `verify-migrations.mjs` does.
- The browser never imports `lib/db` or a module with `import "server-only"`.
- `sq-*` class strings appear only in `src/components/ui/` and `src/lib/ui/`. Role tokens only.
- One terracotta element per surface: the primary action. Selected states use `--fg-primary`.
- Limits: name 80, address 160, description 1000, business name 80, search 80, 10 live venues per owner, price 1 to 10000 whole manat. Phone: optional `+`, then 4 to 15 digits.
- Copy comes from `screens-venues-v1.jsx`, word for word. No em dashes or exclamation marks. Never "Book now", "Reserve" or "Availability".
- Every new screen works in light and dark, at 390px, with 44px targets, and passes axe.
- Route params are typed `{ params: Promise<{ id: string }> }`, not with `RouteContext`.
- Read `node_modules/next/dist/docs/` before using a Next API, and Context7 before any other library API.
- Commit after each task. No attribution lines.

**Gates**, run before every commit:

```bash
pnpm exec prettier --check src e2e scripts && pnpm exec eslint src e2e scripts && pnpm typecheck && pnpm check:design && pnpm check:csrf && pnpm check:auth-logging && pnpm check:require-user && pnpm test
```

"Integration" below means `pnpm dotenv -e .env.local -- pnpm test:integration <file>`.

## Review Focus

1. **The venue list doesn't load inside Create game** (offline, server error): the player can still type a place and use it. Task 12.
2. **Enter in the picker's search box**: it must not submit the half-filled game form. Task 12.
3. **An owner taps Publish and the answer gets lost**: trying again returns the same listing, not a second one. Task 15.
4. **The "is there any venue?" check fails**: the app still opens, with two tabs. Task 10.
5. **A sign-in link with `next=//evil.example`**: the visitor lands on their own home. Task 3.

## Checked while planning

Run on local Postgres 17.6 in transactions that were rolled back.

- `collate "az-x-icu"` sorts the way Azerbaijani does: `Hilltop, Xəzər Hall, Ildırım, İdman Zalı, Qala`. The default collation puts Xəzər near the end. Row comparison and an index both work with it.
- `lower('İ')` gives two characters, so letters must be folded **before** `lower()`.
- The two migrations in Task 1 were generated in a scratch copy and apply to the local database's 4,282 profiles. `authenticated` still can't update `account_type`, and both venue policies survive.

Hosted Supabase was not checked. Before merging, run `select collname from pg_collation where collname = 'az-x-icu'` on staging and production. The index in migration 0009 uses it, so a database without it stops the deploy at the migration step.

## Differences from the boards

| Board | Build | Why |
| --- | --- | --- |
| 55, removed listing | The saved text on one line, `Sahil Park, 12 Shore Street, Sabail` | Only one text is saved with the game. Splitting it at a comma would break names that contain one |
| 50, 51 filters | Links with `aria-current`, not pressed buttons | The filters live in the URL, as on Games |
| 50, no venues at all (not drawn, only reachable by typing the address) | `No venues yet`, sub `Nothing is listed here so far.`, no button | "Clear filters" would do nothing |
| 63 price over 10000 (not drawn) | `Enter 1 to 10000, or leave it empty` | "Enter a whole number" is untrue for 20000 |
| 52, more than 20 games at one venue (not drawn) | The first 20, then `Showing the first 20 games.` | Same wording as My games |
| 54, more venues than one page (not drawn) | `Search to see more venues.` under the list | The picker has no paging |

## File Structure

```
migrations/0008_drop_venue_contact_info.sql, 0009_venues.sql   account type, venue columns, indexes
src/lib/auth/account.ts                  read, claim and require an account type (server)
src/lib/auth/routing.ts                  home per account type, safe `next` (pure)
src/lib/api/client.ts                    browser fetch plumbing, moved out of booking/client.ts
src/lib/venues/{types,schemas,errors,search,cursor,format}.ts   pure
src/lib/venues/{reads,writes}.ts         server only
src/lib/venues/client.ts                 browser writes and the picker's read
src/app/api/v1/{me,me/venue-profile,me/venues,cities,venues,venues/[id]}/route.ts
src/components/booking/v1-field.tsx      V1Field, V1Box, SportGrid, moved out of create-game-form.tsx
src/components/venues/*                  cards, page view, filters, picker, owner parts, form
src/app/(client)/venues.css              ported vv-* styles
src/app/(client)/app/venues/(list)/*, src/app/(client)/app/venues/[id]/*
src/app/(venue)/venue/setup/*            open to undecided accounts
src/app/(venue)/venue/(owner)/*          venue accounts only: dashboard, listing form
scripts/{seed-demo-venues,remove-venue,set-account-type}.mjs, scripts/lib/db-script.mjs
```

---

### Task 1: Migrations 0008 and 0009, and the schema

**Files:**
- Modify: `src/lib/db/schema.ts`
- Create: `migrations/0008_drop_venue_contact_info.sql`, `migrations/0009_venues.sql` (both generated, then edited)
- Test: `src/lib/db/venues-schema.integration.test.ts`

**Interfaces:**
- Produces: enums `accountType`, `priceUnit`; `profiles.accountType` (nullable); `venues.cityId`, `.phone`, `.priceAmount`, `.priceUnit`; `venues.contactInfo` is gone.

- [ ] **Step 1: Write the failing test.** Use `client` from `@/lib/db/client` and `createUser` from `booking.fixtures`. Insert venues with raw SQL. Tests:
  - `a new profile has no account type`: `account_type` is `null` after `createUser`
  - `a price needs its unit`: amount 50 with a null unit rejects with `/venues_price_check/`; so do amounts 0 and 10001 with unit `hour`; 10000 with `hour` succeeds
  - `a venue needs a city, an address and a phone`: leaving out each one rejects with `/null value/`
  - `browser roles cannot write account_type`: `has_column_privilege('authenticated', 'public.profiles', 'account_type', 'UPDATE')` is `false`
- [ ] **Step 2: Run it.** Integration on that file. Expected: FAIL, column `account_type` does not exist.
- [ ] **Step 3: Change `schema.ts` in two rounds.** Dropping and adding columns together makes drizzle-kit ask whether they were renamed, and it fails without a terminal. So:
  1. Remove only `contactInfo`, then `pnpm dotenv -e .env.local -- pnpm exec drizzle-kit generate --name drop_venue_contact_info`
  2. Add everything else, then the same command with `--name venues`

  In `venues`:

```ts
index("venues_live_name_idx")
  .on(sql`${t.name} collate "az-x-icu"`, t.id)
  .where(sql`deleted_at is null`),
index("venues_live_city_idx").on(t.cityId).where(sql`deleted_at is null`),
check("venues_price_check", sql`(price_amount is null) = (price_unit is null) and (price_amount is null or price_amount between 1 and 10000)`),
```

- [ ] **Step 4: Edit the SQL by hand.** The `DO` block goes at the top of 0008. The `UPDATE` goes in 0009, right after `account_type` is added. Read the rest: no policy or table may be dropped, only `contact_info`.

```sql
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.venues) OR EXISTS (SELECT 1 FROM public.venue_owner_profiles) THEN
    RAISE EXCEPTION 'venues or venue_owner_profiles is not empty';
  END IF;
END $$;--> statement-breakpoint
-- Every account so far is a player.
UPDATE public.profiles SET account_type = 'player';--> statement-breakpoint
```

- [ ] **Step 5: Apply and check.** `pnpm dotenv -e .env.local -- pnpm exec drizzle-kit migrate`, then `pnpm dotenv -e .env.local -- node scripts/verify-migrations.mjs`. Expected: `verify-migrations: ok (10 applied, 10 expected)`. Run the test: PASS. Run `drizzle-kit generate` again: it must report no changes.
- [ ] **Step 6: Gates, then commit** `feat(db): add account type and venue listing fields`

### Task 2: Account type on the server

**Files:**
- Create: `src/lib/auth/account.ts`, `src/app/api/v1/me/route.ts`
- Modify: `src/lib/auth/bootstrap.ts`, `src/lib/auth/types.ts`, `src/lib/auth/client.ts`, `src/lib/api/http.ts`, `src/app/api/v1/auth/{signin,session}/route.ts`
- Test: `src/lib/auth/account.integration.test.ts`, `src/app/api/v1/me/route.test.ts`; update `bootstrap.test.ts` and the auth route and client tests

**Interfaces:**
- Produces:

```ts
// types.ts, repeated in client.ts, which must stay browser-safe
export type AccountType = "player" | "venue";
export type SessionUser = AuthUser & { accountType: AccountType | null };

// account.ts, server only. `Queryable` is db or a transaction.
export async function getAccountType(profileId: string): Promise<AccountType | null>;
export async function claimAccountType(q: Queryable, profileId: string, type: AccountType): Promise<void>;
export async function requireAccountType(profileId: string, type: AccountType): Promise<void>;
// claim and require throw new AuthError("WRONG_ACCOUNT_TYPE", 403)
```

- `ensureClientProfile(profileId)` keeps its name and signature. It claims `player`, then inserts the row, in one transaction.
- `authClient.signIn` and `authClient.session` return `SessionUser` (`null` when signed out).
- `GET /me` returns `{ user: AuthUser, accountType, venueProfile: { businessName, contactPhone } | null }`.

`claimAccountType` reads first, so a settled account costs one read and no write. When the type is null it runs `UPDATE profiles SET account_type = :type WHERE id = :id AND account_type IS NULL`. If no row changed, it reads again and compares. A venue claim also requires that no `client_profiles` row exists: an account made while the old release was still running can have games and no type yet, and must not become a venue.

- [ ] **Step 1: Write the failing integration tests:**
  - `the first claim wins and repeating it is fine`: claim player twice resolves; claim venue then rejects with code `WRONG_ACCOUNT_TYPE`, status 403
  - `two devices choosing at once cannot produce both`: `Promise.allSettled` of a player and a venue claim, each in its own transaction, 10 rounds with new users: exactly one is fulfilled each time, and the stored type matches it
  - `an account that already plays cannot become a venue`: insert only a `client_profiles` row, claim venue rejects, the type stays `null`
  - `ensureClientProfile makes an undecided account a player`, and `ensureClientProfile refuses a venue account` (no `client_profiles` row is left behind)
  - `a venue account cannot create a game, request a spot or set a skill level`: `createGame`, `requestSpot` and the skill write each reject with `WRONG_ACCOUNT_TYPE`
- [ ] **Step 2: Run them.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the functions above. Add `WRONG_ACCOUNT_TYPE: "This account can't do that."` to `AUTH_MESSAGES` in `api/http.ts`.
- [ ] **Step 4: Write the failing route tests, then implement.** `GET /me`: 401 when signed out; 200 with exactly the three keys for a venue account; `venueProfile: null` for a player. `POST /auth/signin` and `GET /auth/session` include `accountType`; a signed-out session is still `{ user: null }` and reads nothing from the database.
- [ ] **Step 5: Run unit and integration.** Expected: PASS, and the existing booking integration tests stay green.
- [ ] **Step 6: Gates, then commit** `feat(auth): make an account either a player or a venue`

### Task 3: Routing

**Files:**
- Create: `src/lib/auth/routing.ts` and test, `src/app/(venue)/venue/(owner)/layout.tsx`, `src/app/(venue)/venue/setup/{layout,page}.tsx`
- Move: `src/app/(venue)/venue/page.tsx` to `src/app/(venue)/venue/(owner)/page.tsx`
- Modify: `src/proxy.ts`, `src/app/(client)/app/layout.tsx`, `src/app/(auth)/{boot,signin}/page.tsx`, `src/components/auth/vendor-launch.tsx`
- Test: next to each file; `src/proxy.matcher.test.ts`, `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `getAccountType`, `SessionUser`.
- Produces:

```ts
export function homeFor(type: AccountType | null): "/app" | "/venue" | "/intent";
export function afterSignIn(type: AccountType | null, next: string | null): string;
```

- [ ] **Step 1: Write the failing tests** for `routing.ts`:

```ts
expect(homeFor(null)).toBe("/intent");
expect(afterSignIn("player", "/app/games/1?x=2")).toBe("/app/games/1?x=2");
expect(afterSignIn("venue", "/venue/listings/new")).toBe("/venue/listings/new");
it.each([null, "/venue", "//evil.example", "/\\evil.example", "https://evil.example/app",
  "/application", "/app/../venue", "javascript:alert(1)"])(
  "a player with next=%s goes home", (next) => expect(afterSignIn("player", next)).toBe("/app"));
expect(afterSignIn("venue", "/app/games/1")).toBe("/venue");
expect(afterSignIn(null, "/venue/setup")).toBe("/intent");
```

- [ ] **Step 2: Run, then implement.** Resolve `next` with `new URL(next, "http://squad.invalid")`, require that origin, and match the resolved pathname against the surface itself or the surface plus `/`.
- [ ] **Step 3: Write the failing layout and proxy tests.** The matcher now guards `/venue` and `/venue/listings/new` (move them to the guarded list). `/app` layout: a venue account redirects to `/venue` and `ensureClientProfile` is not called. `(owner)` layout: signed out to `/signin`, undecided to `/venue/setup`, player to `/app`, venue renders. Setup layout: player to `/app`, venue to `/venue`, undecided renders.
- [ ] **Step 4: Implement.** Remove `venue` from the matcher and correct the comment above it. Boot and sign-in use `homeFor` and `afterSignIn`. `useSearchParams` in sign-in needs a `Suspense` boundary, as in `verify/page.tsx`. The setup page is a heading only until Task 13.
- [ ] **Step 5: The button.** `VendorLaunch` becomes a `Link` to `/venue/setup` with second line `Set up a venue account and list it` and icon `chevron_right`. Update its comment and the test.
- [ ] **Step 6: Update smoke e2e.** `venue surface renders` becomes `a signed-out visitor to /venue is asked to sign in`: expect `/signin?next=%2Fvenue`.
- [ ] **Step 7: Gates, then commit** `feat(auth): send players and venues to their own side`

### Task 4: Venue types, validation and formatting

**Files:** Create `src/lib/venues/{types,schemas,errors,search,cursor,format}.ts`, each with a test. Modify `src/lib/booking/schemas.ts` to export `noNul`.

**Interfaces:**
- Produces: the types in spec section 6, the limits as constants (`NAME_MAX`, `ADDRESS_MAX`, `DESCRIPTION_MAX`, `BUSINESS_MAX`, `SEARCH_MAX`, `VENUE_CAP`, `PRICE_MAX`), and:

```ts
export const venueSchema, venueProfileSchema, listVenuesQuerySchema; // zod
export type VenueInput = z.output<typeof venueSchema>;
export type VenueBody = z.input<typeof venueSchema>;
export const VENUE_ERRORS; // INVALID_INPUT 400, NOT_FOUND 404, VENUE_LIMIT 409, with the spec's messages
export class VenueError extends Error { code: VenueErrorCode; status: number }
export function isVenueError(e: unknown): e is VenueError;
export function foldSearch(q: string): string;   // for the query text
export function likePattern(q: string): string;  // %folded, escaped%
export function encodeVenueCursor(c: { name: string; id: string }): string;
export function decodeVenueCursor(s: string): { name: string; id: string } | null;
export function formatPrice(p: Price): string;   // "From 80 ₼ / hour"
export function formatPhone(p: string): string;
export function venuePlace(v: { address: string; city: City }): string; // "12 Shore Street, Sabail, Baku"
```

`WRONG_ACCOUNT_TYPE` stays an `AuthError` (Task 2). `VENUE_GONE` is a `BookingError`, because only `POST /games` throws it (Task 7).

- [ ] **Step 1: Write the failing tests:**
  - phone: `"+994 (00) 555-01-01"` becomes `"+994005550101"`; `"1234"` passes; `"123"`, `"abc"`, `"+"`, `"++994123"` and 16 digits fail
  - price: `null` and missing give `null`; `{ amount: 80, unit: "hour" }` passes; `0`, `10001`, `12.5`, a missing unit and unit `"day"` fail
  - sports: `[]` and an unknown sport fail; `["tennis","football","tennis"]` becomes `["football","tennis"]` (the order of `SPORT_KEYS`, no repeats)
  - text: 80 characters pass and 81 fail for a name; blank fails; `\u0000` fails; a decomposed `o` + `\u0308` is stored as `ö` (NFC); an empty description becomes `null`
  - query: `q` is trimmed, blank means no search, 81 characters fail; a cursor may be up to 500 characters
  - `foldSearch("İDMAN Zalı")` is `"idman zali"`; `foldSearch("GƏNCLİK")` is `"genclik"`; `likePattern("100%_\\")` is `"%100\\%\\_\\\\%"`
  - cursor: `{ name: "Ə|\"x", id }` survives a round trip; an 80-character name of `ə` encodes to at most 500 characters; garbage, a bad id and a name containing `\u0000` decode to `null`
  - `formatPrice({ amount: 80, unit: "hour" })` is `"From 80 ₼ / hour"`; `formatPhone("+994005550101")` is `"+994 00 555 01 01"`; `formatPhone("1234")` is `"1234"`
- [ ] **Step 2: Run them (FAIL), implement, run again (PASS).** `foldSearch` maps `əƏıIİöÖüÜçÇşŞğĞ` to `eeiiioouuccssgg` and then lowercases. The cursor is base64url of `JSON.stringify([name, id])`.
- [ ] **Step 3: Gates, then commit** `feat(venues): add venue types and validation`

### Task 5: Venue reads and writes

**Files:** Create `src/lib/venues/{reads,writes}.ts`, `src/lib/venues/venues.fixtures.ts`, `src/lib/venues/{reads,writes}.integration.test.ts`

**Interfaces:**
- Consumes: Task 2 claims, Task 4 types.
- Produces:

```ts
// reads.ts
export async function listCities(): Promise<City[]>; // by display_order
export async function hasLiveVenues(): Promise<boolean>;
export async function listVenues(q: { sport?: SportKey; city?: string; q?: string; cursor?: string; limit?: number }): Promise<Page<VenueSummary>>;
export async function getVenue(id: string): Promise<VenueDetail>;
export async function listMyVenues(ownerId: string): Promise<VenueSummary[]>;
export async function getMyVenue(ownerId: string, id: string): Promise<VenueDetail>;
export async function getVenueProfile(ownerId: string): Promise<{ businessName: string; contactPhone: string } | null>;
// writes.ts
export async function createVenueProfile(profileId: string, input: VenueProfileInput): Promise<{ existing: boolean }>;
export async function createVenue(ownerId: string, input: VenueInput, idempotencyKey?: string): Promise<{ id: string; existing: boolean }>;
export async function updateVenue(ownerId: string, id: string, input: VenueInput): Promise<void>;
export async function removeVenue(ownerId: string, id: string): Promise<void>;
// venues.fixtures.ts
export async function createOwner(name?: string): Promise<string>;
export function venueInput(over?: Partial<VenueInput>): VenueInput;
```

- `createVenue`, in one transaction: lock the owner's `venue_owner_profiles` row `FOR UPDATE` (no row means `WRONG_ACCOUNT_TYPE`), check for a replay, count live venues, insert the venue and its sports. The replay check comes before the count, so retrying the tenth listing isn't refused. Someone else's key is `INVALID_INPUT`, as in `createGame`.
- `listMyVenues` requires a venue account. An unknown city is `INVALID_INPUT` on a write and an empty list on a read.
- SQL folding must match `foldSearch`: `lower(translate(x, 'əƏıIİöÖüÜçÇşŞğĞ', 'eeiiioouuccssgg'))` on the name and on the address.
- Paging: `(name collate "az-x-icu", id) > (:name collate "az-x-icu", :id::uuid)`, with `limit + 1` rows.

- [ ] **Step 1: Write the failing tests.** The database is shared, so give each test's venues a unique word in the name and filter with `q`.
  - `sorts the way Azerbaijani does`: `["Hilltop","Xəzər","Ildırım","İdman","Qala"]`, created in reverse, come back in that order
  - `pages without repeats or gaps`: 5 venues, two with the same name, `limit: 2`, follow the cursors: 5 distinct ids in list order, last `nextCursor` is `null`
  - `finds letters typed without marks`: `genclik` and `GƏNCLİK` find `Gənclik`; `idman` finds `İdman`; a search also matches the address; `%`, `_` and `\` match only themselves
  - `filters by sport and city together`; a venue found through one sport still lists all its sports
  - `a removed venue is gone everywhere`: `getVenue`, `getMyVenue`, `updateVenue` and a second `removeVenue` reject with `NOT_FOUND`; the lists omit it; its row still exists
  - `someone else's venue is NOT_FOUND` for `getMyVenue`, `updateVenue` and `removeVenue`
  - `the tenth and eleventh at once`: with 9 live, two parallel creates: one succeeds, one rejects with `VENUE_LIMIT`, 10 are live; after removing one, a create succeeds
  - `the same key twice makes one venue`, in turn and in parallel; `a retry of the tenth is not refused`
  - `edit replaces sports, price and description`, and moves `updatedAt`
  - `setup twice keeps the first details`: the second call returns `existing: true` and `businessName` is unchanged; a player gets `WRONG_ACCOUNT_TYPE` and no profile row
  - `a player cannot create or list own venues`: `WRONG_ACCOUNT_TYPE`
- [ ] **Step 2: Run them (FAIL), implement, run again (PASS).**
- [ ] **Step 3: Gates, then commit** `feat(venues): read and write listings`

### Task 6: Venue API and browser client

**Files:**
- Create: the route files `me/venue-profile`, `me/venues`, `cities`, `venues`, `venues/[id]` under `src/app/api/v1/`, `src/lib/api/client.ts`, `src/lib/venues/client.ts`; a test for each
- Modify: `src/lib/api/http.ts`, `src/lib/booking/client.ts`

**Interfaces:**
- Produces: the endpoints in spec section 6, and:

```ts
// lib/api/client.ts, moved from booking/client.ts
export class ApiClientError extends Error { code: string; status: number }
export const apiErrorMessage: (err: unknown) => string;
export async function attemptWrite(write: () => Promise<unknown>): Promise<{ error: string | null; refresh: boolean }>;
export const newIdempotencyKey: () => string;
export async function send<T>(...): Promise<{ result: T; status: number }>; // as today
export async function sendDelete(path: string): Promise<void>;              // succeeds only on 204
// lib/venues/client.ts
export const venuesClient: {
  list(q: { sport?: SportKey; q?: string }, signal?: AbortSignal): Promise<Page<VenueSummary>>;
  createProfile(body: { businessName: string; contactPhone: string }): Promise<void>;
  create(body: VenueBody, idempotencyKey: string): Promise<{ id: string; replayed: boolean }>;
  update(id: string, body: VenueBody): Promise<void>;
  remove(id: string): Promise<void>;
};
// api/http.ts
export async function routeId(params, notFound?: () => Error): Promise<string>; // default: BookingError NOT_FOUND
```

- `booking/client.ts` re-exports the moved names as `BookingClientError`, `bookingErrorMessage`, `attemptWrite` and `newIdempotencyKey`. Its test file must pass **unchanged**, which proves the move.
- `POST /me/venue-profile` returns `{ venueProfile: { businessName, contactPhone } }`, read back after the write.

- [ ] **Step 1: Write the failing route tests**, in the style of `src/app/api/v1/games/route.test.ts`. For every handler: 401 signed out. For every mutation: 403 without the CSRF header. Plus:
  - `POST /venues`: 201 new, 200 replay, 400 for a bad body or key, 409 `VENUE_LIMIT` with `You can list up to 10 venues.`
  - `GET /venues`: 400 for an unknown sport or a broken cursor
  - `/venues/:id`: a malformed id is 404 with `This venue is not available.`; `DELETE` is 204 with an empty body
  - `POST /me/venue-profile`: 201, then 200; 403 for a player
- [ ] **Step 2: Write the failing client tests**: `create` sends the key and reports `replayed` on 200; `remove` resolves on 204 and fails on a 200 page from a captive portal; `list` rejects when `items` isn't an array.
- [ ] **Step 3: Run (FAIL), implement, run again (PASS).** `toApiErrorResponse` maps `VenueError`.
- [ ] **Step 4: Gates, then commit** `feat(api): add venue endpoints`

### Task 7: A venue on a game

**Files:** Modify `src/lib/booking/{types,schemas,errors,games,reads,booking.fixtures}.ts`, `src/app/api/v1/games/route.ts` and their tests. Add `venue: null` to the `GameSummary` fixtures in component and page tests.

**Interfaces:**
- Produces:

```ts
export type GameVenue = { id: string; name: string; address: string; city: City } | null;
// GameSummary gains `venue: GameVenue`
// CreateGameInput gains `venueId: string | null`
// listOpenGames(viewerId, { sport?, cursor?, limit?, venue?: string })
// BOOKING_ERRORS gains VENUE_GONE 409 "That venue was removed. Pick another or type a place."
```

- [ ] **Step 1: Write the failing tests:**
  - schema: `venueId` with a non-blank `locationText` fails; either alone passes; a malformed `venueId` fails
  - integration, `a game keeps its place after the venue is removed`: create with `venueId`; `venue` is set and `locationText` is `"Sahil Park, 12 Shore Street"`; rename the venue and both show the new name; remove it and `venue` is `null` and `locationText` is back to the name saved at creation
  - the row stores the venue's `city_id`
  - an unknown or removed venue rejects with `VENUE_GONE`, and no game or participation row is left
  - `a retry after the venue was removed returns the first game`, not `VENUE_GONE`
  - `listOpenGames({ venue })` returns only that venue's open, future games, and pages
  - route: `GET /games?venue=not-an-id` is 400
- [ ] **Step 2: Run (FAIL), implement, run again (PASS).** In `createGame`'s transaction, before the insert, read the live venue `FOR SHARE`, so a removal can't slip in between. In `reads.ts`, left join live venues and their city, and build `locationText` from them in `buildSummaries`.
- [ ] **Step 3: Gates, then commit** `feat(booking): create a game at a listed venue`

### Task 8: Demo venues and founder scripts

**Files:** Create `scripts/lib/{db-script,demo-venues}.mjs`, `scripts/{seed-demo-venues,remove-venue,set-account-type}.mjs`, `scripts/db-script.test.ts`, `src/lib/venues/scripts.integration.test.ts`. Modify `docs/engineering/architecture.md` (how to run them).

**Interfaces:**
- Produces, in `db-script.mjs`: `parseArgs(argv)`, `connect()` (reads `DATABASE_URL`, prints the host it will change), and `checkTarget({ target, databaseUrl, supabaseUrl, stagingRef })`, which throws unless everything matches. In `demo-venues.mjs`: `DEMO_OWNERS` and `DEMO_VENUES`, with fixed ids.

Rules:
- Without `--yes` every script prints what it would change and exits 0.
- `checkTarget`: `local` needs a `127.0.0.1` or `localhost` host in both addresses. `staging` needs the project ref inside both to equal the constant `STAGING_REF`. Any other target throws. The ref is not a secret, since the web app sends it to every browser. Read it with `supabase projects list` and confirm with the founder which project is staging.
- **Two demo accounts**, because an owner can have at most 10 venues and there are 12. `demo-owner@example.com` ("Sahil Sports") owns Sahil Park and Stonebridge Pitch, so Add venue still works in a demo. `demo-venues@example.com` ("SQUAD Demo") owns the other 10: the eight remaining venues in `screens-venues-v1.jsx` plus two new ones, `Çinar Court` (padel, Baku) and `Xəzər Hall` (volleyball and gym, Lankaran), which show the sorting.
- Accounts are made through `POST {supabaseUrl}/auth/v1/signup` with the publishable key and `DEMO_VENUE_PASSWORD` from the environment, only if the email isn't in `auth.users` yet. No vendor SDK.
- Venues are upserted by id, which also restores one that was removed. Phone numbers start with `+994 00 555`.
- `set-account-type` refuses when the account has any game, any request or a live venue. `venue` also needs `--business-name` and `--phone`, and replaces the `client_profiles` row with a `venue_owner_profiles` row. `player` deletes the `venue_owner_profiles` row. Each switch is one transaction.

- [ ] **Step 1: Write the failing unit tests**: a production-looking address throws for `--target staging`; `--target production` throws; a staging database with a local Supabase address throws; local passes. Demo data: 12 venues, no owner above 10, every sport used, every phone starts with `+99400555`, and every entry passes `venueSchema`.
- [ ] **Step 2: Write the failing integration tests**, running the scripts with `execFile` against local: seeding twice leaves 12 venues with those ids; without `--yes` nothing is written; `remove-venue` sets `deleted_at` and exits 1 for an unknown id; `set-account-type` refuses an account with a game and switches a clean one both ways.
- [ ] **Step 3: Implement, run (PASS), then seed local:** `DEMO_VENUE_PASSWORD=… pnpm dotenv -e .env.local -- node scripts/seed-demo-venues.mjs --target local --yes`
- [ ] **Step 4: Gates, then commit** `feat(scripts): add demo venues and account tools`

### Task 9: Shared UI parts

**Files:**
- Create: `src/components/booking/v1-field.tsx`, `src/app/(client)/venues.css`
- Modify: `create-game-form.tsx`, `src/app/(client)/layout.tsx`, `src/app/globals.css` (section 7), `src/styles/squad/icon-inventory.txt`, `src/lib/ui/icon-names.ts`, `src/components/booking/sport-chips.tsx`

**Interfaces:**
- Produces: `V1Field` (gains `hint?: string` and `count?: string`), `V1Box`, and `SportGrid({ selected, onToggle, describedBy, ...control })` for one or several sports; `SportChips({ active, basePath = "/app/games", keep = {} })`, where `keep` is the other query parameters to carry; icons `call`, `delete`, `edit`, `location_city`, `payments`, `search_off`, `storefront`.

- [ ] **Step 1: Move the field parts.** The create form's existing tests must pass **unchanged**.
- [ ] **Step 2: Write a failing test, then change `SportChips`**: with `basePath="/app/venues"` and `keep={{ city: "baku", q: "a&b" }}` the Football link is `/app/venues?city=baku&q=a%26b&sport=football`, and All drops only `sport`.
- [ ] **Step 3: Icons.** Add the names to both lists, run `pnpm sync:design --icons`, run the parity test.
- [ ] **Step 4: Styles.** Port `venues-v1.css` to `venues.css` without the `.vv` prefix rules that the app already covers (`globals.css` sections 7 and 12, `.v1-sporttile.is-sel`). The active tab's icon becomes `--fg-primary`, as approved. This also changes Home and Games.
- [ ] **Step 5: Gates, then commit** `feat(ui): add shared parts for venues`

### Task 10: Venues tab

**Files:**
- Create: `src/app/(client)/app/venues/(list)/{layout,page,loading,error}.tsx`, `src/components/venues/{venue-card,venue-skeleton,venue-filters,city-filter}.tsx`, `src/lib/venues/filters.ts`, tests
- Modify: `src/app/(client)/layout.tsx`, `src/components/booking/client-chrome.tsx`

**Interfaces:**
- Consumes: `listVenues`, `listCities`, `hasLiveVenues`, `SportChips`.
- Produces: `VenueCard({ venue, href? })` (a plain block without `href`), `ClientChrome({ showVenues, children })`.

- [ ] **Step 1: Write the failing tests:**
  - chrome: with `showVenues` the tabs are Home, Games, Venues in that order, and Venues is current on `/app/venues`; without it there are two
  - layout: **when `hasLiveVenues` rejects, the page renders with two tabs**
  - page: `10 venues` and `A to Z`; with a next page the heading is `Venues` and Show more keeps `sport`, `city` and `q`; an unknown sport or city counts as all; a stale cursor shows the first page; no match shows `No venues match` with a `Clear filters` link to `/app/venues`; no venues and no filters shows `No venues yet`
  - card: name, up to three sports and `+1`, `address, city`, and the price only when there is one
  - search: typing replaces the URL once, 300 ms after the last key, and keeps the other filters; clearing removes `q`; Enter applies at once; when the URL changes through Back, the box follows
  - city sheet: opens from `City: Baku`, lists All cities and every city, marks the current one, and keeps `sport` and `q`
- [ ] **Step 2: Run (FAIL), implement, run again (PASS).** The layout calls `await connection()` from `next/server` and then `hasLiveVenues().catch(() => false)`, with a comment on why the failure is swallowed. The list sits in a `(list)` group so its loading and error screens don't cover the venue page. The heading, search, chips and city filter sit in that group's layout, so the search box keeps its focus while the list under it changes. Selected chips use `aria-current`.
- [ ] **Step 3: Look at it** at 390px in light and dark with the demo venues, next to boards 50 and 51.
- [ ] **Step 4: Gates, then commit** `feat(venues): add the Venues tab`

### Task 11: Venue page and the venue on a game

**Files:**
- Create: `src/app/(client)/app/venues/[id]/{page,not-found}.tsx`, `src/components/venues/venue-view.tsx`, `src/components/ui/sport-tag.tsx`, tests
- Modify: `src/components/booking/detail-view.tsx`

**Interfaces:**
- Produces: `VenueView({ venue, backHref, onBack?, preview?, games?, actions })`. It has no `server-only` import, because the owner's preview renders it in the browser. `updatedAt: null` shows `Updated today`.

- [ ] **Step 1: Write the failing tests:**
  - page: phone is a link to `tel:+994005550101` showing `+994 00 555 01 01`; `Create game here` goes to `/app/games/new?venue=<id>`; without a price or description those blocks are absent; the note reads `SQUAD doesn't book venues. The organizer arranges it with the venue directly.`; no games shows `No open games here yet. Be the first to get one going.`; more than 20 adds `Showing the first 20 games.`
  - a malformed, unknown or removed id shows `This venue is not available` with a link to `/app/venues`
  - preview: `Preview. This is what players see.`; the phone is text, not a link; games are replaced by `Open games at your venue appear here.`
  - game detail: with `venue`, the location row is a link to the venue page with the name and `address, city`; with `venue: null` it is plain text as today
- [ ] **Step 2: Run (FAIL), implement, run again (PASS).** The header uses `SportTint` and `SportGlyph` for the first sport and up to three more small glyphs.
- [ ] **Step 3: Look at it** next to boards 52 and 55. **Step 4: Gates, then commit** `feat(venues): add the venue page`

### Task 12: Venue in Create game

**Files:**
- Create: `src/components/venues/{location-field,venue-picker}.tsx`, tests
- Modify: `create-game-form.tsx` and test, `src/app/(client)/app/games/new/page.tsx`

**Interfaces:**
- Produces:

```ts
export type Place = { kind: "venue"; venue: VenueSummary } | { kind: "typed"; text: string } | null;
export function LocationField(p: { value: Place; onChange(p: Place): void; sport: SportKey | null; error?: string }): JSX.Element;
// CreateGameForm({ venues, initialVenue, venueGone }: { venues: boolean; initialVenue?: VenueSummary; venueGone?: boolean })
```

- [ ] **Step 1: Write the failing tests:**
  - `venues={false}`: today's text field, and no request to `/venues`
  - picking a venue sends `venueId` and no `locationText`; typing sends `locationText` and no `venueId`; removing it sends neither
  - with sport Football, the groups are `Football venues` and `Other venues` and no venue is in both; with no sport chosen, one group `Venues`
  - searching waits 250 ms, and a slow earlier answer never replaces a later one
  - `Use "sah"` is offered whenever there is text, also next to matches; no match adds `No listed venue matches.`
  - **the list fails to load: the sheet says `Venues didn't load` with Try again, and `Use "…"` still works**
  - **Enter in the search box does not call `createGame`**
  - a typed place of 81 to 120 characters can be used and is not sent as a search
  - `VENUE_GONE` on submit clears the venue, shows the message on the field, moves the focus there and keeps everything else in the form
  - `?venue=` fills the venue in and Back goes to that venue; a removed venue shows the same message; a malformed id is ignored
- [ ] **Step 2: Run (FAIL), implement, run again (PASS).** Render the sheet outside the `<form>`. Load when the sheet opens: one request for the sport, one for all, then drop from the second every venue that plays the sport. The search input allows 120 characters. When either list has a next page, show `Search to see more venues.`
- [ ] **Step 3: Look at it** next to boards 53 and 54. **Step 4: Gates, then commit** `feat(venues): pick a venue in Create game`

### Task 13: Venue setup

**Files:** Replace `src/app/(venue)/venue/setup/page.tsx`; create `src/components/venues/venue-setup-form.tsx` and test. Modify `src/app/(venue)/layout.tsx` and the setup layout.

The `(venue)` layout becomes the same phone-width column as the client's, with `core-loop.css`, `venues.css` and the `Toaster`. Its old top bar goes. Setup uses the auth look (`AuButton`, `BackButton`, `Pager`, `auth.css`) with role tokens, so it works in both themes.

- [ ] **Step 1: Write the failing tests:**
  - empty submit shows `Enter your business name` and `Enter a phone number` and focuses the first; `abc` as a phone shows the second
  - the notice reads `This account manages venues only. To play or organize games, sign up with another email.`
  - success replaces to `/venue/listings/new`; two quick taps send once
  - `WRONG_ACCOUNT_TYPE` replaces to `/app`; any other failure shows the error banner and keeps the input
  - Back goes to `/intent` and writes nothing
- [ ] **Step 2: Run (FAIL), implement, run again (PASS).** Next to boards 60 and 61.
- [ ] **Step 3: Gates, then commit** `feat(venues): set up a venue account`

### Task 14: Owner dashboard

**Files:** Replace `src/app/(venue)/venue/(owner)/page.tsx`; create its `loading.tsx` and `error.tsx`, `src/components/venues/owner-header.tsx`, tests.

- [ ] **Step 1: Write the failing tests:**
  - list: `Your venues`, the business name, `2 of 10 venues`, `Add venue` to `/venue/listings/new`; each card has Preview (`/venue/listings/<id>/edit?view=preview`) and Edit, whose accessible names include the venue
  - none: `No venues yet` with one Add venue
  - ten: `You have 10 venues, the most you can list` and no Add venue
  - the account button opens the existing `AccountSheet` with the business name and email
- [ ] **Step 2: Run (FAIL), implement, run again (PASS).** Next to board 62. Loading reuses `VenueSkeleton`, and the error screen reuses the tab's.
- [ ] **Step 3: Gates, then commit** `feat(venues): add the owner dashboard`

### Task 15: Add, preview, edit and remove a listing

**Files:** Create `src/app/(venue)/venue/(owner)/listings/{new,[id]/edit}/page.tsx`, `src/components/venues/{listing-form,remove-venue-sheet}.tsx`, tests.

**Interfaces:**
- Produces: `ListingForm({ cities, phone, venue?, initialView? })`, where `venue` means editing and `initialView: "form" | "preview"`.

- [ ] **Step 1: Write the failing tests:**
  - empty submit shows `Name your venue`, `Choose at least one sport`, `Choose a city`, `Enter the address`, and focuses Name; the phone starts as the one from setup
  - price: `12.5` shows `Enter a whole number, or leave it empty`; `20000` shows `Enter 1 to 10000, or leave it empty`; empty sends `price: null`
  - description shows `0 / 1000` and counts
  - Preview needs the same valid fields, shows what is in the form including unsaved changes, moves the focus to its heading, and Edit returns with every value kept
  - `initialView="preview"` has only Edit until something changes, then Edit and Save changes
  - Publish calls `create` once for two quick taps, toasts `Venue published`, and **replaces** to `/venue`, so Back doesn't return to a filled form
  - **after a lost answer, the banner says `We could not confirm it was saved. It is safe to try again.`, the second attempt sends the same `Idempotency-Key`, and a replay counts as published**
  - a clear refusal says `Your venue was not saved. Nothing you entered is lost.`; `VENUE_LIMIT` shows its own message
  - Save toasts `Changes saved`; Remove asks `Remove Sahil Park?` first, `Keep venue` sends nothing, `Remove venue` toasts `Venue removed`
  - the edit page for someone else's, a removed or a malformed id is the not-available screen with a link to `/venue`
- [ ] **Step 2: Run (FAIL), implement, run again (PASS).** Validate with `venueSchema`. Follow `create-game-form.tsx` for the send guard, focus and uncertain saves. Next to boards 63 to 66.
- [ ] **Step 3: Gates, then commit** `feat(venues): publish, edit and remove a listing`

### Task 16: End to end, accessibility and docs

**Files:** Create `e2e/venues.spec.ts`, `e2e/helpers/venues.ts`. Modify `e2e/auth.spec.ts` where it checks the intent page. Docs: the spec's status, `docs/engineering/db-schema-and-backend-design.md`, `docs/engineering/architecture.md`, `docs/product/scope.md`, `docs/design/screens/venues/README.md`, `.claude/rules/api-and-auth.md` (it says `/venue` is not guarded) and `.claude/rules/data-and-booking.md` (it says phone numbers live only in `auth.users`; a venue's public phone is now in `venues`).

These tests also run on staging after each merge. Give every listing a unique `E2E Venue …` name, and remove an owner's leftovers in `afterEach`, as `cancelLeftoverGames` does.

- [ ] **Step 1: Write the tests:**
  - `an owner lists a venue, a player creates a game there, and it keeps its place after removal`: sign up in the UI, tap Own or run a venue?, set up, publish, edit the name; the player finds it by search, opens it, creates a game with the venue filled in, and sees the link on the game; the owner removes it; the game still shows the place, without a link
  - `each account stays on its own side`: a venue on `/app` lands on `/venue`, a player on `/venue` lands on `/app`, and signing in again as the venue lands on `/venue`
  - `Back from venue setup leaves the account undecided`: then Continue on `/intent` opens `/app`
  - `every venue screen passes axe in light and dark, and fits 390px with long words`: tab, city sheet, venue page, picker, setup, dashboard, form with errors, preview, remove sheet
- [ ] **Step 2: Run everything:** `NODE_ENV=production pnpm build && pnpm test:e2e`, then the whole integration suite. Expected: all pass, the core loop tests unchanged.
- [ ] **Step 3: Update the docs**, then check the links: `python3 -I docs/_tools/links.py docs --skip evidence --skip notes --skip system`
- [ ] **Step 4: Gates, then commit** `test(venues): cover both sides end to end`
- [ ] **Step 5: Hand over.** Ask the founder before pushing or opening the pull request. Before merging, check that staging and production answer on `/api/health` (idle projects pause) and that both have the collation. After staging deploys, seed it with `--target staging`.
