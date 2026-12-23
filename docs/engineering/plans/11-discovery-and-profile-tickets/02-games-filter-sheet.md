# 02: Games filter sheet

**What to build:** A player opens one sheet, picks times of day, skill levels and "has spots left", sees how many games that gives, and applies it.

**Blocked by:** 01

**Status:** done, except the founder's look

**Detail:** Spec: Reading games, Screens and access. F3, F5, F7, F8, S1, S2, S3. Stories 11 to 16, 18, 27 to 31. The sheet, its filter button and its count button are built to be shared with Venues in ticket 05.

- [x] Times of day follow Baku time at every edge the spec lists, and Night covers before 06:00 and from 21:00 on the same date
- [x] A chosen level also shows games for all levels
- [x] More than one time and more than one level can be on, and all filters combine
- [x] "Has spots left" gives full pages and correct counts
- [x] The sheet's button shows the live count for the chosen day, or for all days
- [x] Closing the sheet drops the changes. Reset clears only what is in the sheet
- [x] The filter button shows and announces how many groups are on
- [x] A new count is announced without moving the focus
- [x] The day slider fades days by these filters too
- [x] The founder has seen the top of Games and agreed to it
