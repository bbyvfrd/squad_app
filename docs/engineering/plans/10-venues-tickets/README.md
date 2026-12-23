# Plan 10 tickets

Each ticket is one complete slice that can be tried on its own. Build any ticket whose blockers are done. The order comes from here; the exact names, tests and wording come from [10-venues.md](../10-venues.md), whose Global Constraints apply to every ticket.

All tickets land on one branch, `feat/venues`, and reach `main` together in one pull request.

| Ticket | Blocked by |
| --- | --- |
| [01: Player and venue accounts](01-accounts.md) (done) | None |
| [02: Venue page with demo venues](02-venue-page.md) (done) | 01 |
| [03: Venues tab](03-venues-tab.md) (done) | 02 |
| [04: Create a game at a venue](04-game-at-venue.md) (done) | 03 |
| [05: Venue setup](05-venue-setup.md) (done) | 02 |
| [06: Dashboard and publishing](06-publish-listing.md) (done) | 03, 05 |
| [07: Preview, edit and remove a listing](07-manage-listing.md) (done) | 06 |
| [08: Founder scripts](08-founder-scripts.md) (done) | 02 |
| [09: Full check and docs](09-release-check.md) (done) | 04, 07, 08 |
