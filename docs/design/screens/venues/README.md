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
- 53 and 54 (2026-12-24, on the founder's ask): the picker is a full screen with Back instead of a sheet, and its keyboard opens only with a tap on the search box. Under the box is a fixed `Put a pin on the map`, then `SQUAD venues` and `Google Maps`. A place that is no venue is checked on a second step: a small map with `Move the pin`, the name, the city and `Use this place`. The [place search spec](../../../engineering/specs/2026-12-24-place-search-design.md) has the rules.
- 54 while loading and when the list fails (not drawn): the tab's card skeletons, and its `Venues didn't load` block with `Try again`. Any other place can still be used in both.
- 50: a card has a second link under it, `Create game here`, in ink and not in terracotta. 52: the button of the same name stays at the bottom of the screen.
- 63 and 65: `Find it on Google Maps` above the fields fills in the name, address, city and spot.
- Photos and amenities (not drawn here; 2026-12-29, on the founder's ask, [spec](../../../engineering/specs/2026-12-29-venue-amenities-and-photos-design.md)): 50 and 62 have large cards with the photos across the top, to swipe through. The 76px cover stays under the map and in search. Without a photo, the header of 52 and 64 and the large cards show the court of the first sport in lines on its tint. 52 and 64 have an `Amenities` section above `About this venue`. 63 and 65 have `Amenities` after the price and end with `Photos`.
- A sheet taller than the screen stops 24px under the top and scrolls.
- 61 in dark: Back and the second pager dot follow the theme. The board draws them bright, from the light-only `auth.css`.
- 61 while saving and when it fails (not drawn): as in Create game, `Saving` with a spinner, then the error banner above the fields. A clear refusal says `Your details were not saved. Nothing you entered is lost.`
- 60 stays light only, like every auth screen.
- 62: the dashboard's loading and error states (not drawn) keep the heading `Your venues`.
- 64 opened on a live listing without changes shows its real update date. With unsaved changes it says `Updated today`.
- 63 to 65 when the answer is lost (not drawn): `We could not confirm it was saved. It is safe to try again.` In the preview the banner sits above its buttons.
- 65 for a listing that can't be opened (not drawn): the not available screen of 52, with `It may have been removed.` and a `Your venues` button.
- Maps (not drawn, 2026-12-24): 50 has the Map or List button described in the [core loop README](../core-loop/README.md). 52 has a small map and a Directions button under the facts, and 64 the map without the button. 63 and 65 have an optional "Exact spot" after the address.
