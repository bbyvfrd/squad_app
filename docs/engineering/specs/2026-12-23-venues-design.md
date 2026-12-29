# Venues Design (Plan 10)

**Status:** Approved by the founder on 2026-12-23, screens included. Built the same day on `feat/venues`, not released yet. Build plan: [10-venues.md](../plans/10-venues.md)
**Implements:** the venue decisions in [decisions.md](../../product/decisions.md), "Locked: venues"
**Design source:** the "Venues v1" page in the "Mobile screens SQUAD" project (brief in section 9)
**Schema:** [db-schema-and-backend-design.md](../db-schema-and-backend-design.md). This spec changes `profiles`, `venues` and `venue_owner_profiles`.

## 1. Scope

**In:** account type (player or venue); venue owner onboarding; create, edit, preview and remove a listing; the Venues tab with filters and search; the venue page; picking a venue in Create game; the venue on a game; demo venues; a takedown script and an account-type script.

**Out:** photos (added later, see the [venue photos spec](2026-12-24-venue-photos-design.md)), amenities (added later with larger cards, see the [amenities and photos spec](2026-12-29-venue-amenities-and-photos-design.md)), ratings, distance, maps, featured, popular and saved venues, booking or availability, opening hours, editing a game, editing business details after onboarding, several staff on one venue, notifications to owners.

**Before public launch, not in this build:** real venues added by SQUAD, their "Added by SQUAD" label, the "Is this your venue?" line, the handover script and the contact address.

## 2. Decisions

| # | Decision | Source |
| --- | --- | --- |
| V1 | Player and owner sides go public together; the player side is built first | Founder, 2026-12-23 |
| V2 | "Own or run a venue?" stays on `/intent` and is the only way to become a venue owner | Founder, 2026-12-23 |
| V3 | Account type is exclusive. Only the founder can switch it, by script, when the account has no games, requests or listings | Founder, 2026-12-23 |
| V4 | Required: name, one or more sports, city, address, phone. Optional: description, one price | Founder, 2026-12-23 |
| V5 | Price is whole manat, per hour or per visit, shown as "From 80 ₼ / hour", hidden when empty | Founder, 2026-12-23 |
| V6 | Listings go live on save. Preview is optional. No drafts, no review. Up to 10 per owner. Duplicates are cleaned up by hand | Founder, 2026-12-23 |
| V7 | Venues is the third tab, always there. Until 2026-12-24 it showed only when at least one live venue existed | Founder, 2026-12-23 and 2026-12-24 |
| V8 | One list, all cities by default, A to Z; sport and city filters; search by name or address. The [discovery spec](2026-12-23-discovery-and-profile-design.md) adds price, upcoming games and a second order, lowest price | Founder, 2026-12-23 |
| V9 | Location in Create game is a listed venue or any other place, see the [place search spec](2026-12-24-place-search-design.md), optional, fixed after creation | Founder, 2026-12-23 |
| V10 | A game shows the venue's current name and address, or the ones saved at creation if the listing is removed | Founder, 2026-12-23 |
| V11 | The picker and the venue page say that SQUAD doesn't book venues | Founder, 2026-12-23 |
| V12 | The venue page shows when it was last updated, open upcoming games there, and "Create game" with the venue filled in | Founder, 2026-12-23 |
| V13 | Owners don't see or approve games at their venue and get no notice of them | Founder, 2026-12-23 |
| V14 | Demo venues are invented and never go to production | Founder, 2026-12-23 |
| V15 | The account becomes a venue account when onboarding is saved, not when the button is tapped, so an accidental tap can be undone with Back | Founder, 2026-12-23 |

## 3. Accounts

`profiles.account_type` is the one source of truth: `player`, `venue`, or null while undecided.

| Event | Effect |
| --- | --- |
| Sign-up | null |
| First visit to `/app`, or a first game, request or skill level | null becomes `player`, in the same place that creates `client_profiles` today |
| Venue onboarding saved | null becomes `venue`, and `venue_owner_profiles` is written in the same transaction |
| Anything else | no change |

Each change is one conditional update, `SET account_type = X WHERE id = :user AND account_type IS NULL`. A venue claim also needs an account with no `client_profiles` row, so an account that already plays can't become a venue. If no row changes, the current value is read: the same type is a success, the other type is `WRONG_ACCOUNT_TYPE`. Two devices choosing at once therefore can't produce both.

**Routing**

| Visitor | `/app/*` | `/venue/*` | After sign-in, or from `/boot` |
| --- | --- | --- | --- |
| Signed out | `/signin` | `/signin` | `/welcome` |
| Undecided | becomes a player | `/venue/setup` | `/intent` |
| Player | allowed | redirected to `/app` | `/app` |
| Venue | redirected to `/venue` | allowed | `/venue` |

On `/welcome`, `/signup`, `/signin` and `/intent` a signed-in venue account is sent to `/venue`, whether the phone's Back or an old link led there. Those pages are the same for everyone, so `OwnerGoesHome` in the `(auth)` layout asks from the browser. It also takes the sign-up screens out of the history, so that the next Back leaves the app (2026-12-29).

`/venue` leaves the exemption list in `src/proxy.ts`. The type check itself runs in the two layouts and in `lib/`, because the proxy only knows whether someone is signed in. A `next` parameter is followed only if it belongs to the visitor's own surface.

## 4. Data model

**Migrations 0008 and 0009** (0008 only drops `contact_info`; the plan says why):

- `account_type` enum (`player`, `venue`) and nullable `profiles.account_type`. Every existing profile becomes `player`.
- `price_unit` enum (`hour`, `visit`).
- `venues`:
  - add `city_id smallint NOT NULL` referencing `cities`, `ON DELETE RESTRICT`
  - add `phone text NOT NULL`, and drop `contact_info`, which it replaces
  - `address` becomes `NOT NULL`
  - add `price_amount integer` and `price_unit`, with a check that both are set or both are null, and that the amount is 1 to 10000
  - index `(name, id) WHERE deleted_at IS NULL` for the list, and `(city_id) WHERE deleted_at IS NULL`
- `venue_owner_profiles`: `business_name` and `contact_phone` become `NOT NULL`.

The app has never written to `venues` or `venue_owner_profiles`, so the `NOT NULL` columns need no backfill. The migration checks that both tables are empty and stops if they aren't.

`profiles` is readable by every signed-in user through the Data API, so account type is too. It says nothing private. Write access stays revoked (migration 0007). (Migration 0021 closed the Data API for reads too, on 2026-12-29.)

**Limits:** name 80, address 160, description 1000, business name 80. A phone is an optional `+` and 4 to 15 digits; spaces, dashes and brackets are removed before saving. Short numbers such as four-digit hotlines are allowed.

**Invariants**

- A venue has at least one row in `venue_sports`.
- An owner has at most 10 venues with `deleted_at` null.
- A game with a `venue_id` always has a `location_text`, saved as "name, address" when it was created.
- Removing a listing sets `deleted_at`. The row stays, so `games.venue_id` still points to it.

## 5. Module

All venue logic lives in `src/lib/venues/`, built like `src/lib/booking/`: `types`, `schemas`, `errors`, `reads`, `writes`, `client`. Pages call the reads directly. Browser writes go through `venuesClient`, which never imports `lib/db`. `src/lib/api/http.ts` learns to map `VenueError`.

- **Create** accepts an `Idempotency-Key`, with the same rules as `POST /games`.
- **The 10-listing cap** is checked inside the create transaction, after locking the owner's `venue_owner_profiles` row, so two tabs can't both create the tenth.
- **Edit** replaces the whole listing, sports included, in one transaction.
- **Ownership** is part of every query (`owner_id = :user`). Someone else's venue is `NOT_FOUND`.

`createGame` in `lib/booking` takes an optional `venueId`. In its transaction it reads the live venue, sets `venue_id`, copies "name, address" to `location_text`, and copies the venue's city to `city_id`.

## 6. API (`/api/v1`)

All endpoints need a session. Mutations run the CSRF gate.

| Method and path | Who | Input | Success |
| --- | --- | --- | --- |
| `GET /me` | signed in | | 200 `{ user, accountType, venueProfile }` |
| `POST /me/venue-profile` | undecided or venue | `{ businessName, contactPhone }` | 201, or 200 if it already exists (unchanged) |
| `GET /cities` | signed in | | 200 `{ items: City[] }` |
| `GET /venues` | signed in | `sport?`, `city?`, `q?`, `cursor?` | 200 `{ items: VenueSummary[], nextCursor }`, 20 per page |
| `GET /venues/:id` | signed in | | 200 `{ venue: VenueDetail }` |
| `POST /venues` | venue | `VenueBody`, optional `Idempotency-Key` | 201 `{ venue: { id } }`, or 200 for a replay |
| `PUT /venues/:id` | its owner | `VenueBody` | 200 `{ venue: { id } }` |
| `DELETE /venues/:id` | its owner | | 204 |
| `GET /me/venues` | venue | | 200 `{ items: VenueSummary[] }`, no paging (at most 10) |
| `GET /games` | signed in | adds `venue?` | unchanged |
| `POST /games` | player | adds `venueId?` | unchanged |

`POST /auth/signin` and `GET /auth/session` add `accountType` to the user they return, so a client can choose the right home without a second call.

```ts
type PriceUnit = "hour" | "visit";
type City = { key: string; name: string };
type Price = { amount: number; unit: PriceUnit };
type VenueSummary = {
  id: string; name: string; sports: SportKey[];
  city: City; address: string; price: Price | null;
};
type VenueDetail = VenueSummary & {
  phone: string; description: string | null;
  updatedAt: string; // ISO 8601 UTC
};
type VenueBody = {
  name: string; sports: SportKey[]; city: string; // city key
  address: string; phone: string;
  description?: string | null; price?: Price | null;
};
// GameSummary gains: null when typed by hand, not set, or the listing was removed
type GameVenue = { id: string; name: string; address: string; city: City } | null;
```

`locationText` stays on games. For a live venue it is built from the venue's current name and address, so a client that ignores `venue` still shows the right place.

`POST /games` with both `venueId` and `locationText` is `INVALID_INPUT`.

**Errors**

| Code | HTTP | Message |
| --- | --- | --- |
| INVALID_INPUT | 400 | Check your details and try again. |
| WRONG_ACCOUNT_TYPE | 403 | This account can't do that. |
| NOT_FOUND | 404 | This venue is not available. |
| VENUE_LIMIT | 409 | You can list up to 10 venues. |
| VENUE_GONE | 409 | That venue was removed. Pick another or type a place. |

`VENUE_GONE` comes from `POST /games` when the venue was removed after it was picked.

## 7. List and search

- Order is by name, then id. The cursor holds both.
- Names use letters such as ə, ç, ğ, ı, ö, ş and ü. Sorting must place them the way Azerbaijani does. The list sorts with the `az-x-icu` collation, checked on local Postgres; the plan says how to check the hosted databases before merging.
- Search ignores case and folds those letters, so "genclik" finds "Gənclik". `%`, `_` and `\` in a search are treated as plain text.
- Search text is trimmed, 1 to 80 characters. The sport, city and search live in the URL, so Back and a shared link keep them.

## 8. Screens and routes

| Screen | Route | Reads | Writes |
| --- | --- | --- | --- |
| Venues tab | `/app/venues?sport=&city=&q=` | `listVenues` | |
| Venue page | `/app/venues/[id]` | `getVenue`, `listOpenGames({ venue })` | |
| Create game | `/app/games/new?venue=` | `getVenue` when prefilled | `createGame` |
| Location screen | over Create game | `GET /venues` | |
| Game detail | `/app/games/[id]` | `getGameDetail`, now with `venue` | |
| Venue setup | `/venue/setup` | | `createVenueProfile` |
| Owner dashboard | `/venue` | `listMyVenues` | |
| New listing | `/venue/listings/new` | cities | `createVenue` |
| Edit listing | `/venue/listings/[id]/edit` | own venue | `updateVenue`, `removeVenue` |
| Preview | a view inside the form | form values | |

- The preview renders the same component as the player's venue page, with its buttons off. It shows what is in the form, so it also works before the first save. Opened from the dashboard, where the listing is already live, it has only an Edit button. When it was opened from the form, the phone's Back returns to the form, like Edit.
- The picker loads venues for the chosen sport first, then all others. It has the same search as the tab.
- While no live venue exists, the location screen of Create game has no venues and asks for none. The rest of it is in the [place search spec](2026-12-24-place-search-design.md).
- Without a live venue the Venues tab says so and offers Create game (V7).

## 9. Design brief

**Where:** a new page, "Venues v1", in the "Mobile screens SQUAD" project. The earlier Venues artboards stay as they are for reference. This page replaces them for building.

**Look:** the core loop's own parts: `AppFrame`, `Topbar`, `v1-*` cards, fields, sheets, banners, empty blocks and skeletons. Role tokens only. Light and dark for every artboard. One terracotta element per surface. Venue covers are flat sport tints with the sport's icon, the same treatment as the game page's header, because there are no photos. The [amenities and photos spec](2026-12-29-venue-amenities-and-photos-design.md) changed the cards and covers.

**Copy:** present tense, one verb per button, no em dashes or exclamation marks. Never "Book now", "Reserve" or "Availability".

| # | Screen | States |
| --- | --- | --- |
| 50 | Venues tab | list, filtered, search, loading, no match, error |
| 51 | City filter | sheet |
| 52 | Venue page | full, with no games and no price, not available |
| 53 | Create game, Location | not set, venue picked, typed, venue removed meanwhile |
| 54 | Venue picker | sheet with search, sheet with no match |
| 55 | Venue on a game | live listing, removed listing |
| 60 | "How will you use SQUAD?" | with the venue button |
| 61 | Venue setup | empty, errors |
| 62 | Owner dashboard | listings, first visit, limit reached, account sheet |
| 63 | New listing | empty, filled, errors, save failed |
| 64 | Preview | before publishing |
| 65 | Edit listing | with Remove, remove confirmation |
| 66 | Toasts | published, saved, removed |

Not drawn, because they reuse drawn parts: the dashboard's loading and error states (same as 50), and a form while it is saving (same as Create game).

The venue button's second line changes from "List pitches in the SQUAD Venues app" to "Set up a venue account and list it", since there is no separate app.

**Accessible as built:** real labels, buttons and links; 44px targets; text contrast at AA in both themes; a phone number is a `tel:` link; a filter that is on is announced as pressed.

## 10. Scripts

All three read the database address from the environment, print what they will change, and need a `--yes` to write.

- `scripts/seed-demo-venues.mjs` creates two demo venue accounts, because one can have at most 10 venues, and 12 made-up venues across all eight sports, mostly in Baku. It can run twice without making duplicates. It writes only when the target's address matches the one given in `--target local` or `--target staging`, and it has no production option. The demo password comes from the environment and is never committed. Phone numbers are not valid Azerbaijani numbers.
- `scripts/remove-venue.mjs <id>` takes a listing down.
- `scripts/set-account-type.mjs <email> <player|venue>` refuses if the account has a game, a request or a live listing. Switching to `venue` also needs a business name and phone.

## 11. Testing

- **Unit:** schemas (price pairs, phone clean-up, limits), search folding and escaping, cursor, error mapping, routing table, every route handler, and each screen's states.
- **Integration (local Supabase):** choosing both account types at once; the tenth and eleventh listing at once; someone else's listing; edit replacing sports; a game keeping its location after its venue is removed; a venue account refused on `POST /games`; the order of Azerbaijani letters.
- **E2E:** an owner signs up, sets up, publishes and edits a listing; a player finds it, creates a game there, and sees it on the game; the owner removes it and the game still shows the place. Axe runs on every new screen in both themes. The existing core loop test stays green.

## 12. Build order

1. Migration, account type, routing, `lib/venues`, the API and the scripts.
2. Player side: venue page, tab, picker, venue on a game.
3. Owner side: the button, setup, dashboard, form, preview, edit, remove.

The production deploy already waits for a manual approval. Don't give it between steps 2 and 3 if production has any venue.
