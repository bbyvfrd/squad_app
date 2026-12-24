# Decisions

This is the only home for product decisions. Only the founder locks or reverses one. When a document disagrees with the built app, the app wins.

## Locked: product

- The organizer is the hero user. Organizer and player are roles within a game, not account types.
- Launch covers all of Azerbaijan. The app's copy speaks to Baku and game times are Baku time, but no geographic limit is hard-coded.
- The app is in English for v1.
- Eight fixed sports, all equal: football, basketball, tennis, volleyball, padel, running, gym/fitness, swimming. Users can't add sports.
- Two surfaces: client (`/app`) and venue owner (`/venue`). Venue owners manage listings only and don't create games.
- Approval by the organizer confirms the spot. There is no second confirmation.
- Participation is `requested`, `approved`, `declined` or `cancelled`. There are no penalties, fees or fairness rules. A full game has a [waitlist](#built-to-confirm-editing-a-game-and-the-waitlist), which adds no status.
- Skill levels are advisory. They never block a request.
- The "How will you use SQUAD?" screen is optional. It never limits what someone can do.
- Native iOS and Android come after the web app.
- Venue owners, mostly businesses, have accounts separate from player accounts. Both use one sign-in system, and each gets its own onboarding and home screen. Linking an owner's player account, or several staff on one venue, can come later. Decided and built 2026-12-23.

The rules for creating, requesting, removing and cancelling are D1 to D16 in the [core loop spec](../engineering/specs/2026-10-05-core-loop-design.md). They include the required game fields: sport, title, start and capacity.

## Locked: venues

Decided by the founder on 2026-12-23. Built the same day, not released yet. The details are in the [venues spec](../engineering/specs/2026-12-23-venues-design.md).

- The player side and the owner side go public in the same release. The player side is built first.
- The "Own or run a venue?" button on the "How will you use SQUAD?" screen is how someone becomes a venue owner. Continue and Skip lead to a player account. There is no separate choice screen. The account becomes a venue account when the business name and phone are saved, so a mistaken tap can be undone with Back.
- An account is either a player or a venue. Only the founder can switch it, and only when it has no games, requests or listings. Existing accounts are players.
- A listing can have one cover photo. It is optional: without one, the listing keeps its sport's color and icon. Planned as the step after venues, built 2026-12-24.
- A listing needs a name, at least one sport, a city, an address and a phone number. A description and one "from" price are optional. The price is in whole manat, per hour or per visit, and is information only.
- An owner can have up to 10 listings. They go live when saved, after an optional preview. There are no drafts and no review.
- Venues is the third tab, after Home and Games. It is one list with sport and city filters and a search by name or address. The order is A to Z unless someone changes it.
- An organizer can pick a listed venue or type any place. Location stays optional.
- A game shows the venue's current details. If the listing is removed, it shows the name and address saved when the venue was picked.
- SQUAD doesn't book venues. The venue picker and the venue page both say so.
- Owners don't see, approve or hear about games at their venue.
- Only signed-in people see venues.
- Demos use made-up venues on local and staging, never on production.

## Locked: finding games, search and profile

Decided by the founder on 2026-12-23. Built by 2026-12-24, not released yet. The details are in the [spec](../engineering/specs/2026-12-23-discovery-and-profile-design.md).

- Filters are by city. There is no filter or order by distance. Maps came later, see below.
- Games opens on all upcoming games, soonest first, with a slider for the next 14 days. Its filters are sport, city, time of day, skill level and spots left. A chosen level also shows games for all levels.
- Venues adds filters for price and upcoming games, and can be sorted A to Z or by lowest price.
- Filters stay while someone opens a game or venue and goes back. Tapping the tab clears them.
- When an organizer types a place, they can add a city. It is optional.
- A search bar on Home finds upcoming games, venues and sports. It never finds people.
- Profile is the last tab and only its owner sees it. It shows name, city, levels, games played, games hosted and the most played sport. Name, city and levels can be changed there.
- "Played" means a confirmed spot in a game that started and wasn't cancelled. It includes hosted games. The app doesn't record who turned up.
- Every tap reacts at once and every page has a placeholder. Pages don't slide.
- The invite link is the next feature after this one. Built 2026-12-24, see the open question below.

## Built, to confirm: editing a game and the waitlist

On 2026-12-24 the founder asked for every feature an app like this needs. We picked these two from that ask. Until then, editing was deferred and waitlists were out of v1. The rules are our choices and the founder can change any of them. The details are in the [spec](../engineering/specs/2026-12-24-edit-game-and-waitlist-design.md).

- An organizer can change everything about a game except its sport, until it starts.
- When the time or place changes, confirmed players keep their spots. Each player sees what it was before until they press "Got it", and the organizer sees who hasn't.
- Capacity can't go below the confirmed players.
- A player can ask for a spot in a full game. The request joins the waitlist, in the order people asked, and the player sees their number.
- When a spot opens, the organizer decides who gets it. Nobody is moved up automatically.

## Maps

The founder asked for maps "where it is needed" on 2026-12-24, which reverses the earlier "no maps or distance in v1". Built the same day, not released yet. The founder decided on having maps; the choices below were made while building, and are not locked. The details are in the [spec](../engineering/specs/2026-12-24-maps-design.md).

- Games and Venues each have a map view beside the list, with the same filters.
- A game's page and a venue's page show the place on a map, with directions in Google Maps, Waze or Apple Maps.
- An exact spot is optional. A venue's owner sets it for the venue, and an organizer for a place they typed.
- The app asks for a player's location only when they tap "My location". It stays in their browser.
- The map is free and needs no account: MapLibre with OpenFreeMap.
- The public invite page has no map and no coordinates.

## Locked: implementation

- One Next.js app with two route groups and one backend. The web app is responsive.
- The backend serves web and future native clients through `/api/v1`.
- Stack: Supabase (Postgres and Auth), Vercel, Drizzle ORM, Tailwind with the SQUAD design system, GitHub Actions, Terraform, Zod config, Vitest and Playwright. shadcn/ui is not installed.
- Migrations are the source of truth for the schema.
- Vendors sit behind adapters. See [architecture](../engineering/architecture.md).
- All participation writes go through `src/lib/booking/`, and database constraints make them safe to repeat.
- Identity is a shared account with split profiles. App code is the main authorization layer. See the [database design](../engineering/db-schema-and-backend-design.md).
- Sign-in is email and password today. Phone codes and social sign-in come later. A phone number lives only in `auth.users`.

## Settled on 2026-12-23

Older notes disagreed on these points. The founder's rule was that the built app and its design system win.

| Topic | Older notes said | Settled as |
| --- | --- | --- |
| Market | A global product, or Baku only | Azerbaijan, with Baku-facing copy |
| First sport | Football first | Eight sports from the start |
| Language | English, Russian and Azerbaijani at launch | English for v1 |
| Look | Dark first, Inter Tight, italic headlines | Light first, Montserrat and Karla, no italics |
| Roles | Choose player, organizer or both at sign-up | An optional question; anyone can do both |
| Native apps | Not a goal | The next phase after web |
| Required game fields | Open question | Sport, title, start and capacity |
| Components | Tailwind with shadcn/ui | Tailwind with the SQUAD design system |
| Phone verification | Part of v1 sign-up | Later; email and password work today |
| Tabs | Home and Games only (D11 in the core loop spec), then Home, Games and Venues | Home, Games, Venues and Profile |
| Games filters | Sport only (D2 in the core loop spec) | Sport, city, day, time of day, skill level and spots left |
| Order of venues | A to Z only | A to Z, or lowest price |
| Choosing player or venue | A choice at sign-up | The "Own or run a venue?" button after sign-up |

## Deferred

| Topic | Why | What would unblock it |
| --- | --- | --- |
| Payments | The need is unproven | Evidence that deposits or payments matter at launch |
| How SQUAD makes money | No local evidence on who would pay | Evidence of willingness to pay. See [revenue](../growth/revenue.md) |
| Address search on the map, and order by distance | The free address services limit use and know few places here | Many venues close together, or a paid service |
| Real venues added by SQUAD | A demo doesn't need them | Before public launch: 20 to 30 checked venues marked "Added by SQUAD", an "Is this your venue?" line, a handover script and a public contact address |

## Open questions

Ask the founder. Don't answer these in code.

1. What does an organizer share to invite players? See [invite link](../ideas/invite-link.md). A first version was built on 2026-12-24: a link to a public game page with a picture of the match. The [spec](../engineering/specs/2026-12-24-invite-link-and-sports-design.md) lists what needs confirming, above all that the page shows a game's place to people who aren't signed in.
