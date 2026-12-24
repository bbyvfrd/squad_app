# 04: City for a typed place

**What to build:** An organizer who types a place can add its city, which is already filled in. The game shows its city, and players find it under that city on Games.

**Blocked by:** 01

**Status:** done

**Detail:** Spec: Create game. F15. Stories 37 to 41.

- [x] The city starts as the profile's city, or else the city of the organizer's last game that had one
- [x] The city can be changed or left empty, and never stops a game from being created
- [x] A listed venue brings its own city, and the form doesn't ask for one
- [x] The API refuses a city together with a listed venue, a city without a typed place, and a city that doesn't exist
- [x] A typed place shows its city on the game
- [x] A game returned by the API carries its city: the venue's current one, or the saved one
- [x] A game without a city appears only under All cities
- [x] In a browser, a game created with a city is found by that city
