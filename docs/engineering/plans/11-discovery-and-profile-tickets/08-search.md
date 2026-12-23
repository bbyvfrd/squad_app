# 08: Search from Home

**What to build:** A player taps the search bar on Home and finds upcoming games, venues and sports on one screen.

**Blocked by:** 01

**Status:** done

**Detail:** Spec: Reading games (search text), API. F11, S7. Stories 42 to 51. Search uses the games and venues lists with the same text, so there is no search endpoint. The folding that venue search has becomes shared first.

- [x] Before typing, the screen shows the eight sports, and a sport opens Games with that sport
- [x] Games are found by title, typed place, and a listed venue's current name and address. Only upcoming open games appear
- [x] Venues are found by name or address
- [x] Typing a sport's name also offers that sport
- [x] "genclik" finds "Gənclik" in both groups
- [x] Each group shows five results, and Show more brings the next ones without repeats
- [x] The games list, the games counts and the API take the same search text, and both lists take a limit from 1 to 20
- [x] Opening a result and going back shows the same results
- [x] When nothing matches, the screen offers Create game
- [x] People are never found, and the screen says so
- [x] The Venues tab keeps its own search
