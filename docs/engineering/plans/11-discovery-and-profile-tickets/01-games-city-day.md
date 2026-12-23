# 01: Games by city and day

**What to build:** A player opens Games on all upcoming games, picks a city, slides through the next 14 days and taps a day. The list is split by day. The filters survive opening a game and going back.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Detail:** Spec: Reading games (city, day, counts), Filters in the address, Screens and access. F1, F2, F4, F5 (order), F10, S2, S4, S6. Stories 1 to 10, 17 to 19, 32 to 36. The city button on Venues becomes a shared part first. The counts read and the shared filter module start here, and tickets 02 and 08 add to them.

- [ ] The slider holds 14 Baku days, today included. Tapping the chosen day again shows all days
- [ ] A day with no match for the other filters looks faded, can still be tapped, and is announced as having no games
- [ ] The day numbers leave out the chosen day, so the other days keep their true state
- [ ] Games more than 14 days away stay in the full list
- [ ] A game at 00:30 in Baku is under its Baku date, also when its UTC date is the day before
- [ ] A game at a listed venue follows the venue's current city. After the listing is removed, it follows the city saved with the game
- [ ] Back on a game returns to the list with its filters, and tapping the Games tab clears them
- [ ] An unknown, repeated or out of range value in the address counts as no filter
- [ ] When filters match nothing, the page says "No games match", offers Clear filters and keeps Create game on screen
- [ ] When there are no games at all, the page offers Create game
- [ ] The games list and its counts take the same filters in the API, and the totals match the list
