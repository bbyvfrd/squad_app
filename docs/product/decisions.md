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
- A listing can have several photos, and the first is its cover. They are optional: without one, the listing shows its sport's color and court. The founder asked for one cover photo first (built 2026-12-24) and for several on 2026-12-29.
- A listing needs a name, at least one sport, a city, an address and a phone number. A description and one "from" price are optional. The price is in whole manat, per hour or per visit, and is information only.
- An owner can have up to 10 listings. They go live when saved, after an optional preview. There are no drafts and no review.
- Venues is the third tab, after Home and Games. Since 2026-12-24 it is always there, also while no venue is listed. It is one list with sport and city filters and a search by name or address. The order is A to Z unless someone changes it.
- An organizer can pick a listed venue or any other place. Location stays optional.
- A game shows the venue's current details. If the listing is removed, it shows the name and address saved when the venue was picked.
- SQUAD doesn't book venues. The location screen and the venue page both say so.
- Owners don't see, approve or hear about games at their venue.
- Only signed-in people see venues.
- Demos use made-up venues on local and staging, never on production.

On 2026-12-29 the founder asked for a bare-minimum list of amenities, several photos per venue, and venue cards with larger photos that can be swiped in the list. The choices below were made while building, and are not locked. The details are in the [spec](../engineering/specs/2026-12-29-venue-amenities-and-photos-design.md).

- The amenities are Parking, Changing rooms, Showers, Toilets, Lights, Indoor or covered, Gear rental and Cafe. The venue page lists the ones a venue has. They are no filter.
- A venue can have up to 8 photos.
- The large cards are in the Venues list and on the owner's dashboard. The map and search keep the small ones.

## Locked: finding games, search and profile

Decided by the founder on 2026-12-23. Built by 2026-12-24, not released yet. The details are in the [spec](../engineering/specs/2026-12-23-discovery-and-profile-design.md).

- Filters are by city. There is no filter or order by distance. Maps came later, see below.
- Games opens on all upcoming games, soonest first, with a slider for the next 14 days. Its filters are sport, city, time of day, skill level and spots left. A chosen level also shows games for all levels.
- Venues adds filters for price and upcoming games, and can be sorted A to Z or by lowest price.
- Filters stay while someone opens a game or venue and goes back. Tapping the tab clears them.
- When a place isn't a listed venue, the organizer can add a city. It is optional.
- A search bar on Home finds upcoming games, venues and sports. It never finds people.
- Profile is the last tab and only its owner sees it. It shows name, city, levels, games played, games hosted and the most played sport. Name, city and levels can be changed there. The [picture](#chosen-on-2026-12-24-profile-photos-and-avatars), added on 2026-12-24, is the one part others see besides the name.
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

## Chosen on 2026-12-24: game chat

On 2026-12-24 the founder asked for every feature an app like this needs. Chat had been out of v1, and Claude read that as bringing it in. The details below are Claude's choices, and the founder can change any of them. More is in the [spec](../engineering/specs/2026-12-24-game-chat-design.md).

- Every game has one group chat. There are no private messages between two people.
- The organizer and players with a confirmed spot can read and write. Someone who leaves or is removed loses it at once. A newly confirmed player sees what was written before.
- It is text only: no photos, and links can't be tapped.
- Authors can remove their own messages. The organizer can remove any message in their game. Everyone sees that a message was removed.
- Any message from someone else can be reported, and SQUAD gets a copy of its text. Blocking someone hides what they write from the one who blocked, except from an organizer in their own game, who has to be able to remove it.
- It closes 24 hours after the game ends, or starts if it has no end time, and can be read after that. A cancelled game keeps its chat until then.
- New messages arrive within a few seconds while the chat is open. There are no "seen" marks and no "typing" signs.

## Chosen on 2026-12-24: profile photos and avatars

On 2026-12-24 the founder asked for profile photos, and for our own avatars in the SQUAD style, for men and women, when there is no photo. The details below are our choices, and the founder can change any of them. More is in the [spec](../engineering/specs/2026-12-24-profile-photos-and-avatars-design.md).

- A player can have one photo. They fit it into the circle themselves, and can change or remove it at any time.
- There are twenty avatars: eight men, eight women and four that are neither. Anyone can pick any of them.
- The app never guesses whether someone is a man or a woman. Until they choose, they get one of the four that are neither. The "How will you use SQUAD?" screen asks, and it can be skipped.
- Everyone signed in sees a player's picture next to their name. The public invite page shows none.
- Nobody checks a photo before others see it. It can be reported like a player.

## Chosen on 2026-12-28: the introduction

On 2026-12-28 the founder asked for a longer first-run introduction that shows what SQUAD solves, its features and how to use them, with animation but no 3D. The details below are our choices, and the founder can change any of them. More, with the research behind it, is in the [spec](../engineering/specs/2026-12-28-onboarding-design.md).

- It has eight steps before sign-up. In three of them people try something: they pick their sports, ask for a spot, and answer requests. The games and people are made up, and nothing is sent.
- It can be skipped at any step. Someone with an account can log in from the first.
- The sports picked there are already chosen on "How will you use SQUAD?" after sign-up.
- It is about players and organizers. Venue owners still start from the "Own or run a venue?" button.

## Maps

The founder asked for maps "where it is needed" on 2026-12-24, which reverses the earlier "no maps or distance in v1". Built the same day, not released yet. The founder decided on having maps; the choices below were made while building, and are not locked. The details are in the [spec](../engineering/specs/2026-12-24-maps-design.md).

- Games and Venues each have a map view beside the list, with the same filters.
- A game's page and a venue's page show the place on a map, with directions in Google Maps, Waze or Apple Maps.
- An exact spot is optional. A venue's owner sets it for the venue, and an organizer for a place that is no venue.
- The app asks for a player's location only when they tap "My location". It stays in their browser.
- The public invite page has no map and no coordinates.

Later the same day the founder asked for real Google Maps, with search for places and addresses in Create game, also for venues, a way to create a game from a venue, and the address on a screen of its own. This replaces the free map, which stays for an installation without Google's keys. How it works was chosen while building and is not locked. The details are in the [spec](../engineering/specs/2026-12-24-place-search-design.md).

- One search finds SQUAD's venues first, then places and addresses on Google Maps. A place that is on no map gets a name and a pin.
- The name of a place is the organizer's own. It starts as Google's.
- A venue's owner can fill in the address, city and spot from the same search.
- Every venue in the list and on the map has "Create game here".
- We keep only what Google allows: a place's id, and its spot for 30 days at a time.
- The cost is held at zero by daily limits in Google's console. Over them, search and maps stop for the day and the rest of the app goes on.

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
| Order and filters by distance | Filters are by city, and there are few venues so far | Many venues close together |
| Terms and privacy pages | The app isn't public | Before public launch: both pages, also naming Google Maps, which its terms ask for |
| Real venues added by SQUAD | A demo doesn't need them | Before public launch: 20 to 30 checked venues marked "Added by SQUAD", an "Is this your venue?" line, a handover script and a public contact address |

## Open questions

Ask the founder. Don't answer these in code.

1. What does an organizer share to invite players? See [invite link](../ideas/invite-link.md). A first version was built on 2026-12-24: a link to a public game page with a picture of the match. The [spec](../engineering/specs/2026-12-24-invite-link-and-sports-design.md) lists what needs confirming, above all that the page shows a game's place to people who aren't signed in.
2. How should account safety work? Password reset, changing the email or password, deleting an account, and reporting and blocking players were built on 2026-12-24, when the founder asked for the features this kind of app needs. The [spec](../engineering/specs/2026-12-24-account-safety-design.md) lists what needs confirming, above all what deleting an account does to games, and who reads the reports.
