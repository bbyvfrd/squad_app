# Onboarding: an introduction that shows the app

**Status:** Built 2026-12-28. The founder asked to redo the first-run screens: more steps and detail, about what SQUAD solves, its features and how to use them, with animation but no 3D, based on research, so that people finish signing up. The choices here were made while building, and the founder can change any of them.
**Replaces:** the three 3D slides of artboards 02 to 04. The `three` package went with them.
**Screens:** not drawn. The steps are made of the app's own components.

## What the research says

| Finding | Source | What we did |
| --- | --- | --- |
| Reading a deck of tutorial cards didn't help. In a test with 70 people, 91% of those who read it finished the task and 94% of those who skipped it (no real difference), and the readers found the tasks harder | [Nielsen Norman Group](https://www.nngroup.com/articles/mobile-tutorials/) | Steps to try, not only to read |
| If there are cards: one idea on each, and a Skip that is easy to see | [Nielsen Norman Group](https://www.nngroup.com/articles/mobile-app-onboarding/) | One title and one or two sentences a step. Skip on every step but the last |
| People learn better by doing a thing than by viewing instructions. Keep it quick and optional | [Apple](https://developer.apple.com/design/human-interface-guidelines/onboarding) | Picking sports, asking for a spot and answering requests are real taps |
| Letting people try Duolingo before the sign-up screen raised its daily users by about 20% | [First Round Review](https://review.firstround.com/the-tenets-of-a-b-testing-from-duolingos-master-growth-hacker) | The core loop comes before the account |
| Cutting one app's flow from 28 steps to 19 raised completion from 78% to 87% | [RevenueCat](https://www.revenuecat.com/blog/growth/everlove-onboarding-experiment) | Eight steps, and no question whose answer isn't used |
| Long flows often show progress, ask something personal, then use the answer. The study describes common patterns and doesn't measure results | [Mobbin](https://mobbin.com/blog/the-long-onboarding-a-study-of-1-460-flows) | A progress bar. The sport picked shapes every step after it |

These come from other apps. SQUAD has no analytics, so nothing measures how many people finish.

## The steps

| # | Address | Title | What moves or can be tried |
| --- | --- | --- | --- |
| 1 | `/welcome` | Fill your game without the chase | A group chat loses count, then one game card answers what it asked |
| 2 | `#sports` | What do you play? | **Try:** pick sports |
| 3 | `#find` | Find games in your city | The filter narrows the list, then the map. **Try:** List and Map |
| 4 | `#request` | Ask for a spot, get an answer | **Try:** Request spot. It is pending, then confirmed |
| 5 | `#game-day` | Everyone knows when and where | A reminder, the game chat, directions |
| 6 | `#create` | Set up your own game | The form fills in, then the link to share |
| 7 | `#approve` | You choose who plays | **Try:** approve or decline. A full game puts the rest on the waitlist |
| 8 | `#account` | Take your spot | Everyone is in the circle but you. Leads to `/signup` |

## Behavior

- One button moves on, in the same place on every step. On step 4 it is the "Request spot" button first, as in the app.
- The step is in the address, so the phone's Back goes one step back, a reload stays, and Back on sign-up returns to step 8. A swipe works too.
- The first sport picked is the one in the examples. Without a pick it is football.
- The picks are kept in the tab (`sessionStorage`), because there is no account yet. "How will you use SQUAD?" starts with them, and its Continue saves them on the profile. Its Skip still saves nothing.
- An invite link's `next` is carried through to sign-up and log in.
- Each scene plays once and rests. With reduced motion it shows its end at once.
- Scenes that can't be tapped are hidden from screen readers, because the text says the same. A new step's text is read out.
- Light only, like every `(auth)` screen.

## Where it is

- `src/app/(auth)/welcome/`: the page with the copy, and `onboarding.css` with the motion. No animation library.
- `src/components/auth/onboarding/`: `demos.tsx` (the eight scenes), `sample.ts` (the made-up games and people), `use-beats.ts` (timing), `use-step.ts` (the address), `picked-sports.ts`.

When a feature shown here changes, change its scene too.
