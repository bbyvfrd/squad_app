# Finding games, search and profile (Plan 11)

**Status:** Approved by the founder on 2026-12-23. Built by 2026-12-24 on `feat/discovery-and-profile`, not released yet. Build tickets: [11-discovery-and-profile-tickets](../plans/11-discovery-and-profile-tickets/README.md). Where the build settled something the approved text left open or said otherwise, the text now says what was built, and "Settled while building" lists it.
**Implements:** "Locked: finding games, search and profile" in [decisions.md](../../product/decisions.md)
**Builds on:** the [core loop spec](2026-10-05-core-loop-design.md) and the [venues spec](2026-12-23-venues-design.md). It replaces D2 (sport is the only filter), D11 (tabs) and the sorting part of V8 (A to Z only).
**Screens:** not drawn. There is no prototype, by the founder's choice.
**Changed since:** maps and distance came on 2026-12-24, see the [maps spec](2026-12-24-maps-design.md).

## Problem Statement

A player can narrow the Games list only by sport. Someone who wants to play on Saturday evening in Ganja has to read every open game. The Venues list has sport, city and search, but can't be narrowed by price or by where games are happening, and it has one fixed order.

Nothing searches the whole app, so a player who knows a game's title or a venue's name has to guess which tab it is in.

A player can't see or change their own details. The app asks for their level in a sport once, when they first request a spot, and there is no screen to correct it. No screen saves their city.

The app also feels dead. After a tap nothing visible happens for a moment, then the next page jumps in. On Home, the Gym / Fitness item sits crooked in the sport row.

## Solution

- **Games** gets a city button, a slider with the next 14 days, and a filter sheet for time of day, skill level and spots left.
- **Venues** gets a filter sheet for price and upcoming games, and a choice of order.
- **Home** gets a search bar that opens a search screen for games, venues and sports.
- **Profile** becomes a tab that only its owner can see, with their details, levels and stats, and a way to change them.
- **Create game** asks for an optional city when the place is typed, so those games can be found by city.
- **Every tap** reacts at once, and every page has a placeholder shaped like the page that is coming.

## User Stories

**Choosing a day**

1. As a player, I want Games to open on all upcoming games, so that I don't land on an empty day.
2. As a player, I want to slide through the next 14 days, so that I can plan around my week.
3. As a player, I want to tap a day and see only that day's games, so that I can find one when I'm free.
4. As a player, I want to tap the chosen day again to go back to all days, so that undoing it is easy.
5. As a player, I want days without matching games to look faded, so that I don't open them for nothing.
6. As a player, I want faded days to follow my other filters, so that they stay true when I pick a sport or a city.
7. As a player, I want the list split by day, so that I can see when each game is without reading every card.
8. As a player, I want games more than 14 days away to stay in the full list, so that nothing is hidden by the slider.
9. As a player, I want a game at 01:00 on Saturday to appear under Saturday, so that the day matches the date on its card.

**Filtering games**

10. As a player, I want to filter games by city, so that I see only games I can get to.
11. As a player, I want to filter by morning, afternoon, evening or night, so that games fit my day.
12. As a player, I want to pick more than one time of day, so that I can keep my options open.
13. As a player, I want to filter by skill level, so that I find games at my level.
14. As a player, I want games open to all levels included when I pick a level, so that I don't miss games I can join.
15. As a player, I want to pick more than one level, so that I can look a step above or below mine.
16. As a player, I want to see only games with spots left, so that I don't open full ones.
17. As a player, I want the sport row to stay on the screen, so that changing sport takes one tap.
18. As a player, I want all my filters to work together, so that the list is exactly what I asked for.
19. As a player, I want games soonest first, so that the next game is always at the top.

**Filtering and sorting venues**

20. As a player, I want to see venues up to a price I choose, so that I can stay in my budget.
21. As a player, I want to choose between a price per hour and per visit, so that I compare like with like.
22. As a player, I want venues without a price hidden only while the price filter is on, so that I still find them otherwise.
23. As a player, I want to see venues that have upcoming games, so that I can join people already playing there.
24. As a player, I want that filter to follow the sport I picked, so that a tennis game doesn't bring up a venue when I want football.
25. As an organizer, I want to sort venues by lowest price, so that I can find a cheap place for my game.
26. As a player, I want venues A to Z by default, so that a name I know is where I expect it.

**Using the filters**

27. As a player, I want one sheet with every remaining filter, so that I don't hunt for them.
28. As a player, I want the filter button to show how many filters are on, so that I know why the list is short.
29. As a player, I want the sheet's button to say how many results I will get, so that I don't apply filters that find nothing.
30. As a player, I want to close the sheet without applying, so that I can change my mind.
31. As a player, I want to reset the sheet, so that I can start again.
32. As a player, I want my filters kept when I open a game or a venue and come back, so that I don't lose my place.
33. As a player, I want tapping the tab again to clear the filters, so that an old filter doesn't hide games from me.
34. As a player, I want "No games match" and a way to clear my filters when nothing fits, so that I'm never stuck.
35. As an organizer, I want Create game offered when there are no games at all, so that I can start the first one.
36. As a player, I want to share or bookmark a filtered list, so that it opens the same way later.

**Creating a game**

37. As an organizer, I want to add a city when I type a place, so that players in my city can find my game.
38. As an organizer, I want the city already filled in, so that I don't choose it every time.
39. As an organizer, I want the city to be optional, so that it never stops me from creating a game.
40. As an organizer, I want a listed venue's city used by itself, so that I'm not asked for something SQUAD knows.
41. As a player, I want a typed place to show its city, so that I know where it is.

**Search**

42. As a player, I want a search bar at the top of Home, so that I can look for something as soon as I open the app.
43. As a player, I want to find upcoming games by title or place, so that I can reach one a friend told me about.
44. As a player, I want to find venues by name or address, so that I can check a place I heard of.
45. As a player, I want to see the sports before I type, so that I can start with one tap.
46. As a player, I want results in separate groups for games and venues, so that I know what I'm looking at.
47. As a player, I want five results in each group and a way to show more, so that one group doesn't bury the other.
48. As a player, I want "genclik" to find "Gənclik", so that I can type on any keyboard.
49. As a player, I want to open a result, go back and see the same results, so that I can compare a few.
50. As an organizer, I want Create game offered when nothing matches, so that a missing game becomes a new one.
51. As a player, I want to know that people are not searchable, so that I'm comfortable joining.

**Profile**

52. As a player, I want a Profile tab, so that my details are easy to reach.
53. As a player, I want only me to see my profile, so that my history stays private.
54. As a player, I want to see and change my name, so that organizers know who is asking.
55. As a player, I want to save my city, so that Create game starts with it.
56. As a player, I want to see and change my level in each sport, so that organizers get a true picture as I improve.
57. As a player, I want to set a level before I request a spot, so that I'm not asked in the middle of it.
58. As a player, I want to see how many games I played and hosted, so that I can look back on what I've done.
59. As a player, I want to see the sport I play most, so that my profile feels like mine.
60. As a new player, I want an empty profile to look normal, so that zero games doesn't look like an error.
61. As a player, I want a link to my past games, so that I can look one up.
62. As a player, I want the theme and sign out on my profile, so that all my settings are in one place.
63. As a player, I want a clear message when a change isn't saved, so that I can try again without retyping.

**Loading and polish**

64. As a player, I want everything I tap to react at once, so that I know it worked.
65. As a player, I want a placeholder shaped like the next page, so that nothing jumps when it arrives.
66. As a player on a slow connection, I want the list to show that it is updating when I change a filter, so that I don't tap twice.
67. As a player who turned off motion on my phone, I want placeholders to stay still, so that the app is comfortable to use.
68. As a player, I want the sport row on Home to line up, so that the app looks finished.
69. As a venue owner, I want the same quick reactions and placeholders, so that my side feels as good.
70. As someone using a screen reader, I want filters, days and results announced clearly, so that I can use all of this too.

## Implementation Decisions

### Decided by the founder, 2026-12-23

| # | Decision |
| --- | --- |
| F1 | Location is by city. No distance, maps or "near you" |
| F2 | Games opens on all upcoming games. The slider holds the next 14 days, today included, by Baku date |
| F3 | One scrolling filter sheet on both screens, with Reset and a button that shows the live count |
| F4 | Sport and city stay outside the sheet. One sport at a time |
| F5 | Games sheet: time of day, skill level, has spots left. No sorting: soonest first |
| F6 | Venues sheet: price, has upcoming games, order |
| F7 | By start time: Morning 06:00 to 12:00, Afternoon 12:00 to 17:00, Evening 17:00 to 21:00, Night 21:00 to 06:00. More than one can be on |
| F8 | A chosen level also shows games for all levels. More than one can be on |
| F9 | Price is per hour or per visit, then a maximum. Lowest price lists hourly venues first, then per visit, then those with no price |
| F10 | Filters last while someone opens an item and goes back. Tapping the tab clears them |
| F11 | Search opens from Home on its own screen. It finds upcoming games, venues and sports, never people. The Venues tab keeps its own search |
| F12 | Profile is a private tab and replaces the Account button on Home |
| F13 | Name, city and levels can be changed. No photo, email or password change. Since 2026-12-24 there is a [photo or an avatar](2026-12-24-profile-photos-and-avatars-design.md) |
| F14 | Played counts a confirmed spot in a game that started and wasn't cancelled, hosted games included |
| F15 | A typed place takes an optional city. It starts with the profile's city, or the city of the organizer's last game that had one |
| F16 | My games stays where it is. Profile only links to it |
| F17 | Every tap reacts at once and every page has its own placeholder. No sliding page animations |
| F18 | The Home sport row says "Gym". "Gym / Fitness" stays everywhere else |
| F19 | Venue owners get F17 only |

### Settled while writing this spec

The grilling didn't cover these. They follow from the decisions above. The founder approved them with the spec.

| # | Choice | Why |
| --- | --- | --- |
| S1 | Changes in the sheet apply when its button is tapped. Closing the sheet drops them | The button with a count has no purpose otherwise |
| S2 | Reset clears what is in the sheet. "Clear filters" on an empty list clears everything, sport, city, day and search included | Each clears what the person can see from there |
| S3 | The number on the filter button counts groups in the sheet that are on. The order of venues doesn't count | Order hides nothing |
| S4 | A sport with no games now says "No games match", because sport is a filter. The Create game button stays on screen in that state | The old sport message offered Create game, and that must not get lost |
| S5 | The price slider runs from 5 to 150 ₼ in steps of 5. Its top end means any price | Taken from the earlier Venues board |
| S6 | A game at a listed venue is filtered by the venue's current city. Once the listing is removed, the city saved with the game is used | The filter must agree with the address on the card |
| S7 | Typing a sport's name in search also offers that sport | Sports are part of what search finds |
| S8 | Hosted games are counted as games started and not cancelled, like played ones | The two numbers must be comparable |
| S9 | If two sports tie for most played, the one played last wins | One answer, always the same |
| S10 | A level can be changed but not removed | A level never blocks anyone, so nothing depends on removing it |
| S11 | "Past games" opens My games on Playing, Past | Hosting is one tap away on the same screen |

### Settled while building

| # | What was built | Why |
| --- | --- | --- |
| B1 | "Show more" on Search reads the group again, five longer, and the address holds how many are shown. It stops at 50 and asks for a narrower search. The approved text had it follow the list's cursor | Back can then bring back everything that was on screen |
| B2 | `GET /me/starting-city` was added to the API | A native app needs the same first city in Create game |
| B3 | A price unit alone means any price in that unit. It counts as a filter that is on, and hides venues without a price and those priced the other way. The slider is off until a unit is picked | An hour and a visit can't be compared |
| B4 | Reset in the Venues sheet also returns the order to A to Z | The order is in the sheet |
| B5 | The sheet's button says "Show games" or "Show venues", without a number, while a count is slow or has failed. With no result it says "Show 0 games" and still works | A failed count shouldn't block the filters |
| B6 | One unknown value in a list, such as `time=morning,noon`, drops that whole filter on the page | Half a filter would show games nobody asked for |
| B7 | Search offers a sport from two letters on. When only a sport matches, Create game isn't offered. The city of a typed place isn't searched | One letter fits nearly every sport |
| B8 | Create game asks for a city once a place is typed, and doesn't ask if the cities can't be read. "Last game" is the last created one, at a listed venue or cancelled ones included | The city must never stop a game from being created |
| B9 | An account that hasn't chosen a side yet reads as an empty profile. Only a venue account is refused. Changing a profile makes the account a player | Reading must not write |
| B10 | On Profile, all eight sports are listed, with "Not set" where there is no level. "Most played" is hidden until a first game | A new profile must look normal |
| B11 | The four tabs are always the same. Until 2026-12-24 the Venues tab showed only while a venue was listed | Tabs that move under a finger cause wrong taps |
| B12 | The API takes a `day` outside the 14 days. The page ignores one | The slider's length belongs to the screen, and an API client may show another |
| B13 | `PATCH /me/profile` returns the whole profile | A client can show the result without asking again |
| B14 | Someone who may not see a page gets its placeholder, with none of the page's content, and is then sent away | A placeholder shows at once only if nothing waits for the account check before it |
| B15 | Back follows the way someone came: from a game opened on a venue's page to that venue, and from there to the filtered list. A page already on the way keeps its place | Otherwise the filters were lost after a second page, and Back could go round between two |
| B16 | Migration 0010 stops Supabase's Data API from giving a player's city to other accounts | F12 makes the profile private, and every signed-in account could read that column |

### Reading games

- The open games read gains city, day, times of day, levels, spots left and search text. Every one is optional and they combine with "and". Values inside times and levels combine with "or".
- Times of day and days are worked out in Baku time from the start time. Night covers two parts of the same calendar date, before 06:00 and from 21:00.
- "Has spots left" compares confirmed players with capacity in the query itself. Filtering a page after reading it would give short pages and wrong counts.
- The order and the paging cursor stay as they are.
- A second read returns counts for a set of filters: a total, and one number for each of the 14 days. The day itself is left out of the day numbers, so the slider can fade days while one is chosen. The sheet's button uses the total for the chosen day, or for all days.
- Search text matches the title, a typed place, and a listed venue's current name and address. It uses the folding and escaping the venue search already has.

### Reading venues

- The venue list read gains price unit, maximum price, upcoming games and order. A count read takes the same filters.
- "Has upcoming games" means at least one open game that hasn't started, in the chosen sport if there is one. Full games count.
- Lowest price breaks ties by name, then id. Each order has its own cursor, and a cursor from one order is refused in the other.

### Filters in the address

- Every filter is part of the page's address, as sport, city and search are on Venues today. Unknown, repeated or out of range values count as no filter, so an old link never breaks the page.
- Back on a game or a venue returns to the list with its filters, also after going from one to the other. Before this, both pages' Back buttons opened the plain list.
- One shared, pure module reads and writes the filters for each list. The page, the sheet, the slider and the chips all use it.

### Create game

- The typed place takes a city key. A city together with a listed venue, or without a typed place, is refused as invalid input, and so is a city that doesn't exist.
- The city is saved in the game's existing city column. A game without one appears only under All cities. Games already created with a typed place stay without a city.
- A game returned by the API carries its city: the venue's current one, or the saved one.

### Profile

- One read returns the name, email, city, level per sport and stats. One write changes the name, the city or both. Levels use the write that exists.
- A venue account gets the existing wrong account type error.
- The name uses the sign-up rules. The write must change the name that other people see, which is the display name when there is one.
- Stats are counted when read. Nothing new is stored.
- The tabs are Home, Games, Venues and Profile. Venues still appears only while a live venue exists.
- The account sheet leaves the player side. The owner side keeps it.

### API

Everything a screen uses is available to a native app through `/api/v1`. All of it needs a session, and changes pass the CSRF gate.

| Method and path | Change |
| --- | --- |
| `GET /games` | adds `city`, `day`, `time`, `level`, `spots`, `q`, `limit` |
| `GET /games/counts` | new. Same filters. Returns `total` and `days`, each day with a date and a count |
| `POST /games` | adds `city`, for a typed place only |
| `GET /venues` | adds `unit`, `maxPrice`, `games`, `sort`, `limit` |
| `GET /venues/count` | new. Same filters. Returns `total` |
| `GET /me/profile` | new. Name, email, city, levels and stats |
| `PATCH /me/profile` | new. Name, city or both. An empty city clears it. Returns the whole profile |
| `GET /me/starting-city` | new. The city Create game starts with, or null |
| `PUT /me/sport-skills/:sport` | unchanged |

- `time` and `level` take several values separated by commas. `day` is a Baku date, also one outside the 14 days. `maxPrice` below 150 needs a `unit`. `sort` is `name` or `price`. `limit` is 1 to 20.
- The API refuses a malformed value as invalid input. Only the pages ignore it.
- There is no search endpoint. The search screen asks the games and venues lists with the same text and a limit of five, and "Show more" asks again with a limit five higher. That stays inside the server, which isn't held to the API's limit of 20: an API client gets more with the list's cursor.

### Schema

No table or column is added: games and profiles already have a city, and levels have their own table. Migration 0010 only changes who may read `profiles.city_id` (B16). The query plans were checked with every filter on at once, on 19,000 live venues, 90,000 games (27,000 of them open and upcoming) and 630,000 requests, on a busy laptop. Every query took under 60 ms, except counting all open games with spots left without another filter, at about 180 ms. No index was added.

### Loading and taps

- Every page on both sides has its own placeholder with the shape of the page, including Home, game page, venue page, Create game, Manage requests, search, Profile and the owner's pages.
- A placeholder only shows at once if the surrounding layout doesn't wait for data first. So the layouts start the account check without waiting for it, and every page waits for it before it reads anything. Someone who may not see a page gets its placeholder and is then sent away.
- Changing a filter keeps the same page, so its placeholder doesn't show. The control reacts at once and the old list is marked as updating until the new one arrives.
- Placeholders stand still when the phone asks for reduced motion.
- The crooked Gym item was the long label wrapping onto a second line.

### Screens and access

- Everything uses the existing parts: sheet, chips, segmented control, fields, cards, empty blocks and placeholders. The day slider and the price slider are the new parts.
- One terracotta element per screen. A chosen day, chip or filter uses the neutral selected look that sport chips have.
- Targets are at least 44px and text meets AA in both themes, faded days included.
- A faded day can still be tapped and is announced as having no games. The filter button announces how many filters are on. A new result count is announced without moving the focus.

## Testing Decisions

Agreed with the founder on 2026-12-23: rules against a real database, journeys in a real browser. No new kind of test.

**A good test** checks what a player or an API client can observe: which games come back, in what order, what the screen says. It doesn't check how a query is written or which component was used, so the code can change without the test changing.

| Where | What it covers | Like today's |
| --- | --- | --- |
| The booking, venue and profile functions, on local Postgres | Every filter alone and combined; Baku day and time edges; spots left; city of a listed, removed and typed place; counts matching lists; price order and paging; search folding; stats; profile changes | Booking and venue read tests |
| The app in a browser, on the production build | Filter, open a game, go back, clear; create a game with a city and find it; search; change a profile; accessibility in both themes at 390px | Core loop and venues journeys |
| Pages, controls and API routes, without a database | Empty, error and loading states; reading filters from an address; refusing bad input; signed out and wrong account | Venues page, filter and route tests |

**Edges that need their own case**

- 05:59, 06:00, 11:59, 12:00, 16:59, 17:00, 20:59, 21:00 and 00:30 in Baku
- A game that is late on one UTC date and early on the next Baku date
- The last day of the slider and the day after it
- A game that fills up or starts while the list is open
- A venue whose owner changes its city after a game was created there
- Two venues with the same price across a page break
- A player with no games, only cancelled games, or only declined requests

The existing core loop and venues journeys must stay green. Staging allows about 30 sign-ups in five minutes and the browser tests already make about 31, so new journeys reuse accounts and don't sign up more.

## Out of Scope

- Distance, maps and asking for a phone's location
- A venue filter or a game type filter on Games, and sorting games
- Sorting by relevance, popularity or rating
- Searching for people, recent searches and saved searches
- Public profiles, photos, ratings, attendance, and changing email or password
- Saved games and venues, venue photos, banners and featured items
- Notifications, reminders and chat
- Showing which hours a venue is free
- Editing a game, including adding a city to one that exists
- Search and Profile for venue owners
- Invite links. They come right after this

## Further Notes

- The founder asked for one decision round, then building and testing one part at a time. Good places to cut: Games filters with the city in Create game, Venues filters, Profile, search, then loading and taps. None of them needs a schema change.
- With no drawn screens, the first look at the new layout is the built one. The top of Games carries the most risk, because the title, city, sports, days and filter button share it. Build it early and show it before the rest.
