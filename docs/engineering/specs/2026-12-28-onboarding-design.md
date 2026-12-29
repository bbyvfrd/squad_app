# Onboarding: an introduction that shows the app

**Status:** Second version, built 2026-12-29. The first one (2026-12-28) had steps to try: pick sports, request a spot, approve players. The founder found that confusing, "as if I'm requesting a real game or approving real players", and asked for animations alone, snappier and more striking, that explain what SQUAD does and how it works. The scenes, words and timing were chosen while building, and the founder can change any of them.
**Replaces:** the three 3D slides of artboards 02 to 04. No 3D, by the founder's decision.
**Screens:** not drawn.

## What the research says

| Finding | Source | What we did |
| --- | --- | --- |
| Reading a deck of tutorial cards didn't help. In a test with 70 people, 91% of those who read it finished the task and 94% of those who skipped it (no real difference), and the readers found the tasks harder | [Nielsen Norman Group](https://www.nngroup.com/articles/mobile-tutorials/) | Nothing to read but a title of a few words. The scene does the telling |
| If there are cards: one idea on each, and a Skip that is easy to see | [Nielsen Norman Group](https://www.nngroup.com/articles/mobile-app-onboarding/) | One idea a scene. "Create account" and "Log in" are there all the time, so there is nothing to skip |
| People learn better by doing a thing than by viewing instructions. Keep it quick and optional | [Apple](https://developer.apple.com/design/human-interface-guidelines/onboarding) | Quick and optional: about 34 seconds. Doing it was the first version, and the founder decided against it |
| Cutting one app's flow from 28 steps to 19 raised completion from 78% to 87% | [RevenueCat](https://www.revenuecat.com/blog/growth/everlove-onboarding-experiment) | No question, and no step anyone has to take |

These come from other apps. SQUAD has no analytics, so nothing measures how many people finish.

## The scenes

| # | Title | What moves |
| --- | --- | --- |
| 1 | Who's in? Nobody knows | A group chat piles up, faster and faster, and the count ends in a question mark |
| 2 | SQUAD gets everyone in | Ten players fly into a circle on a court while the count runs to 10. The time, the place and "Full" land under it |
| 3 | Find a game in your city | A radar sweeps a map, games of every sport drop on it, and one comes closer with its time and spots left |
| 4 | Ask to join, get your spot | A request flies to the organizer, a check comes back, and the player jumps into the open spot |
| 5 | Host your own game | Sport, time, place and players roll into place, merge into one game, and it reaches six friends |
| 6 | You choose who plays | Players are let in one by one and a ring fills to 10. The rest get "Waitlist" |
| 7 | Show up and play | A reminder rings, a friend is on the way, three players run in and one scores |
| 8 | Eight sports, one SQUAD | Every sport and its players turn around the mark |

## Behavior

- It is only watched. Nothing in a scene can be tapped, and nothing is drawn like a button, a form or a request to answer.
- It plays by itself and rests on the last scene, which keeps turning slowly.
- Like a story, a tap goes on, a tap on the left goes back, a swipe does the same, and a finger held on it pauses. There is a pause button too.
- Each scene has its own color and opens as a circle over the one before.
- An invite link's `next` is carried through to sign-up and log in.
- With reduced motion nothing plays. Each scene shows its end, and an arrow in the corner goes on.
- The scenes are hidden from screen readers. Each has a sentence of its own for them, read out when someone moves by hand.
- The colors are its own, so a dark theme changes nothing here.

## Where it is

- `src/app/(auth)/welcome/`: `page.tsx` plays the film, and `film.css` has the colors and all the motion. No animation library.
- `src/components/auth/onboarding/`: `story.ts` (titles, words, seconds) and `scenes.tsx` (what is on each stage, and when it enters).

The bar of a scene fills by a CSS animation and its end brings the next scene, so one rule pauses everything.

When a feature shown here changes, change its scene too.
