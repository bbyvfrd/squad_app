# 02: Venue page with demo venues

**What to build:** A player opens a demo venue by its address and sees its sports, address, phone, price, description and when it was last updated.

**Blocked by:** 01

**Status:** ready-for-agent

**Detail:** [10-venues.md](../10-venues.md). Task 4, whole. Task 5: `listCities`, `getVenue`, `venues.fixtures.ts`. Task 6: `lib/api/client.ts`, `routeId`, `VenueError` mapping, `GET /cities`, `GET /venues/:id`. Task 8: the shared script helper and the demo venues. Task 9, whole. Task 11: the page, without the games section and without Create game here (ticket 04).

- [ ] Seeding twice leaves the same 12 venues, and without `--yes` nothing is written
- [ ] The seed refuses any target except local and staging
- [ ] The phone number is a link that calls the venue
- [ ] A removed, unknown or malformed venue shows "This venue is not available"
- [ ] The create form and booking client tests pass unchanged after their shared parts move
- [ ] Works in light and dark, next to board 52
- [ ] Every test the plan lists for these parts passes, and so do its gates
