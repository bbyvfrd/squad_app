# Core loop design handoff (Plan 09)

Read only design source for Plan 09 (`docs/engineering/plans/09-core-loop.md`). Translate it to the app's stack; never import or render these files.

## Where the design lives

- **Live project:** Claude Design, "Mobile screens SQUAD", project id `229378e4-bae8-4173-b6d9-6196c29d342b`, https://claude.ai/design/p/229378e4-bae8-4173-b6d9-6196c29d342b
- **Board:** `all_screens/All Screens.html` (49 artboards, each in light and dark). The board is the rendered spec; open it in Claude Design to see any screen.
- **Read access from Claude Code:** the `claude_design` MCP (`mcp__claude_design__read_file`, project id above).

## Files in this folder

| File | What it is | Status |
|---|---|---|
| `v1-shared.jsx` | Shared layer: two tab chrome, badges, game card and row, spots bar, sheets, confirm sheet copy, toast copy, skeleton | Staged 2026-10-05 |
| `home.css`, `games.css`, `detail.css` | Base `hm-*`, `gm-*`, `gd-*` styles the v1 screens build on | Byte copies from the 2026-10-05 export (unchanged in the live project) |
| `tokens.css` | The design project's SQUAD tokens. Reference only: the app's tokens live in `src/styles/squad/` | Byte copy |
| `phone.jsx` | `MIcon` (Material Symbols wrapper) used by every screen | Byte copy |
| `v1.css`, `screens-home.jsx`, `screens-games.jsx`, `screens-detail.jsx`, `screens-manage.jsx`, `screens-create.jsx`, `screens-mygames.jsx`, `screens-toasts.jsx`, `All Screens.html` | The core loop screens and their styles | Staged by Plan 09 Task 0 from the live project |

Out of scope here: `screens-venues.jsx` / `venues.css` (a later plan), and the auth screens (already built from `docs/design/screens/auth-screens/`).

## Artboard map (board number, component, state)

| # | Screen | Component and props |
|---|---|---|
| 11 | Home (plus account sheet) | `HomeActive`, `HomeActive sheet="account"` |
| 12 | Home, new user | `HomeEmpty` |
| 13 | Games: browse, loading, empty (football), error | `GamesScreen state=...` |
| 14 | Game detail, player: can request, pending, confirmed, declined, cancelled by you, removed, full, game cancelled, started | `GameDetail state=...` |
| 20 to 22 | Request a spot: set level, confirm, request sent | `GameDetail sheet="level"`, `sheet="confirm"`, `state="pending" toast="sent"` |
| 23 to 27 | Game detail, organizer: pending requests, none, full, cancelled, started | `GameDetail view="organizer" state=org...` |
| 28 to 32 | Manage requests: pending, none, full, approving, read only | `ManageRequests state=...` |
| 33 to 38 | Create game: empty, filled, errors, submitting, save failed, game created | `CreateGame state=...` |
| 39 to 44 | My games: hosting and playing, upcoming and past, empty | `MyGames seg tab empty` |
| 45 to 49 | Sheets (cancel request, leave, remove player, cancel game) and toasts | `GameDetail sheet=...`, `ToastBoard` |

## Deviations the build applies (agreed 2026-10-05)

- Sport and avatar tints use the app's canonical identity classes (`SportChip`, avatar classes), not the design's `oklch(var(--tint-*))` inline math.
- Status badges keep the canonical `.sq-badge` variants through `StatusBadge` and `src/lib/ui/mappings.ts` (requested uses `is-waiting` labelled Pending, approved `is-open` Confirmed, declined `is-full` Declined). The design's new `is-pending`, `is-confirmed`, `is-declined` are visually equivalent and go upstream later.
- Raw ramp colors in `v1.css` (`--steel-*`, `--linen-*`, `--terra-*`, two `rgba`) are mapped to role tokens when ported.
- One terracotta accent per screen: on Create game the required asterisks and focus ring are not terracotta.
- Dropped: the hardcoded "Baku" line under the location, the "See all" link on Who's going, the About section when a game has no notes.
- Added: a Hosting badge on your own games in the Games list, a "Show more" button for paging.
- The game detail hero band and its glyph tile take the canonical sport hue through the ui-owned `SportTint` and `SportGlyph` (`src/components/ui/sport-chip.tsx`), in light and dark. This replaces the design's inline oklch math, and `SportChip`, which is invisible on the band (same tint lightness). The tint rules are a bridge in `src/app/globals.css`, to upstream to SQUAD.
- "Location not set" on game detail uses `--fg-body`, because `--fg-caption` fails AA contrast on the light card.
- A selected sport chip takes the `--fg-primary` ring, not the canonical terracotta wash (terracotta is the one primary action per screen). Bridge in `src/app/globals.css`.
- Spots bars keep the canonical `Spots` copy ("8/14 players"), not "8 of 14 confirmed".
- The Games list head counts only a complete list ("12 open games"). With more pages, or on a later page, it says "Open games": there is no total to show.
- Home shows only the sections that have games; a cancelled game's row says Cancelled in place of the pending count or the viewer's status.
- Game detail: the Organizer role, the "This game is full" note and the "Open" slot labels use `--fg-body`, because `--fg-caption` and `--fg-muted` fail AA contrast there. The dark "Full" spots state takes `--fg-body` too (bridge in `src/app/globals.css`).
- Send request is inert for half a second after the level step, so a double tap on "Skip for now" cannot send. A level that could not be saved is said inside the sheet, not by toast.
- Roster and organizer avatars show neutral initials until there is a per-person identity tint.
- The organizer's Pending requests row stays a link with nothing pending while there is a confirmed player, so Remove player stays reachable ("No pending requests."). With only the organizer in, it is static, as designed.
- Manage requests: the waiting rows are not dimmed while an action runs (the design's 55% opacity takes their text under AA); the disabled buttons carry the state. "Game is full" uses `--fg-body` for the same reason.
- Manage requests on a cancelled game (not drawn): the neutral banner says "You cancelled this game", and the summary drops the spots left line.
- A game that has started (game detail, Manage requests, the invite page; not drawn) shows no "Open" badge and no "spots left", like a past card. It says "This game has started" until its end time, then "This game is over". Without an end time that is a day after the start.
- Manage requests: under a confirmed player's name, Remove and the options button move to a line of their own on a narrow phone, so the name is never broken into letters. The dot between two facts belongs to the second, so none is left hanging at the end of a line.
- Create game: the form, foot and banner drop the design's extra 22px inside the padded scroll, so the screen keeps the same gutter as the others.
- Create game: date and times are native inputs (spec D13), so their empty text and picker icon are the browser's, with no "Pick a date" text or chevron. "· Optional" uses `--fg-body`, because `--fg-caption` fails AA on the linen page. Capacity cannot go below 2, so the design's "At least 1 spot" error cannot happen.
- Create game: when the save is uncertain (offline, a success without our body, or any 5xx), the failure banner says "We could not confirm it was saved. It is safe to try again." in place of "Your game was not saved", which may be untrue. The retry reuses its Idempotency-Key.
- My games: a past card has no "Open" badge, no "spots left" and no pending count, so nothing reads as still open to act on ("Full" and "Cancelled" stay). The inactive Upcoming/Past tab uses `--fg-body` (`--fg-caption` fails AA). The Hosting/Playing and Upcoming/Past controls are links.
- My games, not drawn: the past empty states say "No past games" with "Games you hosted (or requested) move here once they start.", with no button. The read has no cursor, so a longer list says "Showing the first (or latest) 50 games.".
- My games, not drawn: a past game you hosted has a Play again button at the foot of its card, and on its detail page. It opens Create game with the game's details and the next date on the same weekday.
- Past cards are not dimmed as a whole (the design's 72% opacity takes their text under AA): the card fill goes, the title takes `--fg-body`, and only the sport chip and spots bar dim.
- Home, Playing lists only pending and confirmed spots (as drawn). Not drawn: when every upcoming game was left or declined, the section keeps its "See all" with "No pending or confirmed spots." and no rows.
- A game card shows a player no status beside "Cancelled", and a past card drops "Pending" for a request never answered.
- Long links and words wrap anywhere on every screen and sheet, so a pasted map link never widens the phone.
- Dates show the year when it is not the current year in Baku ("Wed 2 Jun 2027"), so a mistyped year is visible.
- With players confirmed and nothing pending, a host reads "No pending requests" on game detail, Home rows, My games cards and Manage requests; "No requests yet" means only the organizer is in.
- Not drawn: the bell on Home and the Notifications screen. The bell is a round 44px icon button beside the avatar, and its count is in ink, because terracotta is Create game's. The list uses the My games rows. A line's icon takes a status color only where it is that status: green for a confirmed spot, ochre for a request that waits, red for a cancelled game. A seen line loses its card fill, like a past game.
- Not drawn: the error screen for the other app pages ("This screen didn't load", with a way back to Home), and the error alert inside the account sheet when sign out fails ("You're still signed in").
- Pushed screens: the back button starts at the same 22px gutter as the content (drawn at 14px, and 16px on the hero band).
- A game card's title takes up to two lines before it is cut (drawn as one), and stacked avatars overlap by 3px, not 10px, so the initials stay readable.

## Taken from the older boards (2026-12-24)

These parts are drawn on the older Home and game detail boards of the live project (`home_screen/`, `game_detail/`), not on the v1 boards. The founder asked for the drawn parts that were missing.

- Home, "Your next game" (`hm-upcoming`): the soonest game with a confirmed spot, hosting or playing. It leads with the day and the time on the sport's tint, and its game is not repeated in the rows below. When it is the only game of its role, "See all" moves up to it. A pending request never takes this place.
- Home, venues (`VenuesNear`): a sideways row of up to six, in the player's city, or in every city when theirs is unknown or has none. "Near you" is dropped, because location is by city.
- Home, entrance (`hm-reveal`): the parts under the sport row fade in and rise 10px, 60ms apart. It is CSS only, so nothing can stay hidden, and it is off for reduced motion. The parts above it stay still, because the placeholder already shows them.
- Request a spot, note (`JoinSheet`): an optional note of up to 200 characters, on the confirm step instead of a step of its own. The organizer reads it in Manage requests, before and after approving. Nobody else sees it, and there is no reply.
- Not taken: the city button, Explore tiles, trainers, distance, prices, ratings, messages and map. Maps were built later on 2026-12-24, see below.

## Not drawn: editing and the waitlist (2026-12-24)

Built from the parts above, for the [editing and waitlist spec](../../../engineering/specs/2026-12-24-edit-game-and-waitlist-design.md).

- Edit game is the Create game form, filled in, with "Save changes". The sport is shown but can't be changed. A line above the button says how many players will see a new time or place.
- Game detail, organizer: "Edit game" is an outline button above "Cancel game".
- Game detail, changed: an info banner says what the time or place was, with a "Got it" button. Until then the game's cards carry an info badge, "Changed".
- Game detail, full: "Join waitlist" takes the place of the "This game is full" note, and opens the request sheet. Someone waiting has the `is-waiting` badge labelled Waitlist, and their number.
- Manage requests, full: the heading is "Waitlist", each row has its number, and "Add spots" opens Edit game.

## Maps (2026-12-24)

Not drawn. The [maps spec](../../../engineering/specs/2026-12-24-maps-design.md) has what they do.

- Games: the line above the list has the order under the count, and a 44px Map or List button at its end. The map takes the rest of the screen, without the Create game button. A pin is the sport's tile with a tip, and a tap opens the same game cards in a panel over the map.
- Game detail: under the place, a small map and a Directions button. Without an exact spot the button says "Find on a map".
- Create game and Edit game: Location is one card. Empty, it opens the location screen; filled, it has a small map, the name, the address, Change and Remove. The [Venues README](../venues/README.md) describes the screen.
- With Google's keys the map is Google's, in the same colours. Its logo and terms are never covered: the map ends where the panel of cards begins.
- The one terracotta element of a map view is the dot that says where you are.
- Pins in dark have a grey edge (`--fg-caption`), because the land has the colour of a surface.
