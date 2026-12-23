# 06: Profile tab

**What to build:** A player opens Profile from the last tab and sees their name, email, city, level in each sport and stats, with a link to past games, the theme and sign out.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Detail:** Spec: Profile. F12, F14, F16, S8, S9, S11. Stories 52, 53, 58 to 62. Changing details comes in ticket 07.

- [ ] The tabs are Home, Games, Venues and Profile. Venues still appears only while a live venue exists
- [ ] Only the owner of a profile can read it, and a venue account gets the wrong account type error
- [ ] Played counts confirmed spots in games that started and weren't cancelled, hosted games included
- [ ] Hosted counts games that started and weren't cancelled
- [ ] If two sports tie for most played, the one played last wins
- [ ] A player with no games, only cancelled games or only declined requests sees a normal profile, not an error
- [ ] "Past games" opens My games on Playing, Past
- [ ] The Account button is gone from Home, and the owner side keeps its account sheet
- [ ] A failed sign out says so, as it does today
- [ ] Reading the profile writes nothing
