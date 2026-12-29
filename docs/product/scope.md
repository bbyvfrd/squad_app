# Product — Multi-Sport Coordination App (v1)

> The current v1 scope. The decisions behind it are in [decisions.md](decisions.md).

## What we're building

Recreational sports coordination for Azerbaijan. It replaces messy chat/call coordination with one clear loop: organizers create games, players request spots, organizers approve or decline, and approval confirms the spot. It is **not** a booking or payments product in v1.

## Core loop

1. Sign up / log in.
2. Optionally say how you will use SQUAD. This never limits what you can do.
3. Organizer creates a game.
4. Player browses, opens detail, requests a spot.
5. Organizer approves/declines → **approved = confirmed** (no payment, no second confirmation).
6. Venue info shows as read-only context.

## Personas

- **Organizer (hero).** Creates games; reviews and approves/declines requests; sees approved players, pending requests, and spots left; marks basic cancellations.
- **Player (secondary).** Browses and filters games and venues, or searches for them; views game detail; requests a spot; sees an explicit status.
- **Venue owner (tertiary).** Creates, edits, and previews a venue **listing** only — no games, bookings, calendars, or analytics.

## Locked scope

| Area                 | Decision                                                                        |
| -------------------- | ------------------------------------------------------------------------------- |
| Hero user            | Organizer                                                                       |
| Launch geography     | Azerbaijan-wide (don't hard-code geo)                                           |
| First UI language    | English                                                                         |
| Sports               | football, basketball, tennis, volleyball, padel, running, gym/fitness, swimming |
| Surfaces             | Client app (players + organizers); venue owner app (venue owners)               |
| Client onboarding    | an animated introduction in eight scenes that can be left at any time, then an optional "How will you use SQUAD?" question; anyone can organize and play. Its "Own or run a venue?" button opens venue onboarding instead |
| Venue owner role     | manage listings only, from an account separate from player accounts             |
| Participation        | requests require organizer approval                                             |
| Confirmation         | approval immediately confirms the spot (no extra step)                          |
| Cancellation/dropout | basic status tracking only                                                      |

## Surfaces & screens

- **Client app** (`/app`): signup/login · organizer dashboard · browse games · game detail · create game · edit game · request management · game chat · venues list · venue detail (read-only) · location screen in create game (venues, places and addresses) · search · profile · account and security · notifications (from the bell on Home), with reminders before a game. One page needs no account: the invite page of a game (`/g/:id`).
- **Venue owner app** (`/venue`): onboarding · dashboard · create listing · edit listing · listing preview · account and security. Sign-up, login and password reset are shared with the client app.

## Domain model (product objects — authoritative schema: `../engineering/db-schema-and-backend-design.md`)

Identity is implemented as **split profiles** (`profiles` + optional `client_profiles` / `venue_owner_profiles`); the conceptual `User` below maps onto that. See the schema doc for tables, keys, indexing, and RLS.

| Object              | Key fields                                                                                                                                                                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **User (identity)** | account = `profiles` (id, `full_name`, optional `display_name`, optional `city_id`, a photo or an avatar, `account_type`: player or venue, empty until chosen); client surface = `client_profiles` (marker — any client can organize and play); venue surface = `venue_owner_profiles` (business_name, contact_phone); a person's own phone in `auth.users` only |
| **Skill**           | `client_sport_skills` — per-user per-sport `skill_level` (5-tier: beginner/intermediate/amateur/advanced/professional); advisory — never gates joining, drives organizer indicator only                                                                          |
| **Sports to see first** | `client_sports`: the sports a player picked at sign-up or on Profile; private, only orders their own screens |
| **City**            | `cities` lookup (key, name); used on `profiles.city_id` (where Create game starts), `games.city_id` and `venues.city_id` (what the city filters use)                                                                                                                                                    |
| **Venue**           | id, owner_id, name, supported_sports[] (via `venue_sports`), city_id, address, phone, optional description, optional price (whole manat, per hour or per visit), amenities[] from a fixed list of eight, up to 8 photos                                                                                                                                                            |
| **Game**            | id, organizer_id, optional venue_id, sport (→ `sports`), title, starts_at, optional ends_at (CHECK > starts_at), optional skill_level (null = all levels), optional city_id, capacity, location_text, notes, status                                              |
| **Participation**   | id, game_id, player_id, status (`requested`\|`approved`\|`declined`\|`cancelled`); unique `(game_id, player_id)`                                                                                                                                                 |
| **Message**         | id, game_id, author_id, body, its place in the chat, who removed it (author or organizer)                                                                                                                                                                        |

## States

- **Account type:** player or venue, never both. Only the founder can switch it.
- **Client roles:** organizer + player are per-game roles; every client user can do both.
- **Participation:** requested / approved / declined / cancelled. A request on a full game is on its waitlist.
- **Screen states:** loading / loaded / empty / validation error / save failure / load failure / success.

## In scope

Client app (player + organizer), venue owner app (listings only), organizer-first game creation, editing + request management, a waitlist for full games, player browse/detail/request, approval-based participation, basic cancellation status, a group chat for each game, a photo or an avatar for each player, the fixed eight sports, Azerbaijan-wide scope, English UI, read-only venue context, maps of games and venues with directions, search for places and addresses on Google Maps.

## Out of scope (v1)

Payments/deposits/refunds/checkout · venue booking calendars or availability · ratings/reviews/reputation · replacement/penalties/fairness rules · admin panel · venue analytics · venue-owner game creation · tournaments/leagues/teams · native mobile (planned next, after the web app).

## Success criteria

A user can sign up, browse games by sport, create a game, request to join, approve/decline as an organizer, see an approved spot with no payment or extra confirmation, and create/edit a venue listing. The product must make the core loop real — it does not need to be polished or monetizable first.
