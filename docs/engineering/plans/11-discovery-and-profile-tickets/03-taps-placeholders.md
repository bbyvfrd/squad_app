# 03: Quick taps and placeholders

**What to build:** Everything a player or venue owner taps reacts at once, and every page that exists today shows a placeholder shaped like itself. The sport row on Home lines up.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Detail:** Spec: Loading and taps. F17, F18, F19. Stories 64, 65, 67 to 69. A placeholder can't show while a layout above it waits for data, and the layouts on both sides do today, so deal with that first. Whichever of this ticket, 06 and 08 lands later keeps the Home placeholder in step with Home.

- [ ] Placeholders show at once on a slow connection, not after the account or the tabs have been read
- [ ] A signed-out visitor and the wrong kind of account are still sent away, and see none of the page's content
- [ ] Home, game page, venue page, Create game, Manage requests and the owner's pages each have their own placeholder
- [ ] Nothing jumps when the page replaces its placeholder
- [ ] Links, tabs, chips, cards and buttons react at once on both sides
- [ ] Placeholders stand still when the phone asks for reduced motion
- [ ] Pages don't slide
- [ ] The crooked Gym item is reproduced before it is fixed. Home says "Gym", and everywhere else says "Gym / Fitness"
