# Plan 11 tickets

Each ticket is one complete slice that can be tried on its own. Build any ticket whose blockers are done. The order comes from here. The rules, the edges to test and the reasons come from the [spec](../../specs/2026-12-23-discovery-and-profile-design.md), and there is no separate plan. F and S numbers point to its decision tables.

The work is on `feat/discovery-and-profile`, which starts from `feat/venues`.

| Ticket | Blocked by |
| --- | --- |
| [01: Games by city and day](01-games-city-day.md) (done) | None |
| [02: Games filter sheet](02-games-filter-sheet.md) (done, waiting for the founder's look) | 01 |
| [03: Quick taps and placeholders](03-taps-placeholders.md) (done) | None |
| [04: City for a typed place](04-typed-place-city.md) (done) | 01 |
| [05: Venues filter sheet and order](05-venues-filter-sheet.md) (done) | 02 |
| [06: Profile tab](06-profile-tab.md) (done) | None |
| [07: Change my profile](07-change-profile.md) (done) | 06 |
| [08: Search from Home](08-search.md) (done) | 01 |
| [09: Full check and docs](09-release-check.md) | 02, 03, 04, 05, 06, 07, 08 |

The founder looks at the top of Games when 02 is done, before the tickets after it are built.

## For every ticket

- It brings its own API changes and tests. Rules are tested on local Postgres, journeys in a browser, and pages, controls and routes without a database.
- Anything a screen uses is reachable through `/api/v1`. The API refuses a malformed value; the pages ignore it.
- A new page brings its own placeholder. A filter change marks the old list as updating until the new one arrives.
- New screens work in light and dark at 390px, with 44px targets, and pass the accessibility check. One terracotta element per screen.
- New browser tests reuse accounts, because staging limits sign-ups.
- No table or column is added.
- The core loop and venues journeys stay green, and so do the gates in `CLAUDE.md`.
