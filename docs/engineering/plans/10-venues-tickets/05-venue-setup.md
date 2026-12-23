# 05: Venue setup

**What to build:** Someone taps "Own or run a venue?", enters a business name and phone, and has a venue account.

**Blocked by:** 02

**Status:** done

**Detail:** [10-venues.md](../10-venues.md). Task 5: `createVenueProfile` (`getVenueProfile` exists since ticket 01), `createOwner`. Task 6: `POST /me/venue-profile`, `venuesClient.createProfile`. Task 13, whole, except that success goes to `/venue` until ticket 06 adds the listing form.

- [x] Leaving with Back keeps the account undecided
- [x] Two quick taps send once, and repeating setup keeps the first details
- [x] A player account can't be turned into a venue here
- [x] Works in light and dark, next to boards 60 and 61
- [x] Every test the plan lists for these parts passes, and so do its gates
