# Venues design handoff (Plan 10)

Read only design source for Plan 10 (`docs/engineering/plans/10-venues.md`). Translate it to the app's stack; never import or render these files. Approved by the founder on 2026-12-23.

**Live page:** "Venues v1" in the "Mobile screens SQUAD" project, https://claude.ai/artifact/XZL6x7kqtAiQHaSgZx9yfH#page-all_screens-Venues-v1-html (35 boards, each in light and dark). The founder has to share it before anyone else can open it.

| File | What it is |
| --- | --- |
| `screens-venues-v1.jsx` | Every screen and its exact copy. The `SECTIONS` list at the end maps board numbers to components and states |
| `venues-v1.css` | The `vv-*` styles, role tokens only |
| `Venues v1.html` | The page that loads them |

They build on the shared parts in [../core-loop/](../core-loop/): `v1-shared.jsx`, `v1.css`, `home.css`, `games.css`, `detail.css`.

Every venue, address and phone number in here is made up.

## Deviations the build applies

Listed in Plan 10, "Differences from the boards". Add to this section when the build finds more.

- The clear button in a field is 44px, not 36px, to meet the 44px target.
- Sport tags and small header glyphs use the app's icon sizes (16 and 24px), and list sports in the app's order.
- Placeholders use `--fg-body` in every form of the app, as these boards draw them. The core loop's `--fg-muted` is under 4.5:1.
- 54 while loading and when the list fails (not drawn): the tab's card skeletons, and its `Venues didn't load` block with `Try again`. A typed place can still be used in both.
- A sheet taller than the screen stops 24px under the top and scrolls.
- 61 in dark: Back and the second pager dot follow the theme. The board draws them bright, from the light-only `auth.css`.
- 61 while saving and when it fails (not drawn): as in Create game, `Saving` with a spinner, then the error banner above the fields. A clear refusal says `Your details were not saved. Nothing you entered is lost.`
- 60 stays light only, like every auth screen.
