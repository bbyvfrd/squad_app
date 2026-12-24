# Invite link and saved sports

**Status:** Built 2026-12-24. The founder asked for the planned features to be finished and left the choices to the build. The choices under "To confirm" are waiting for the founder's review.
**Builds on:** the [core loop spec](2026-10-05-core-loop-design.md) and the [discovery and profile spec](2026-12-23-discovery-and-profile-design.md), whose next feature was the invite link.
**Screens:** the invite page is not drawn. It is the game detail screen's parts. `/intent` is artboard 08 with the sports group only.

## Invite link

- The link is `/g/{game id}`. There is no token: a game id can't be guessed, and every signed-in player can open any game anyway. The unused column `games.share_token` stays for the day a link has to be revocable.
- **Sharing.** Game detail has a share button for everyone, and an "Invite players" row for the organizer, while the game is open and hasn't started. It opens the phone's share sheet with a message (title, sport, time, place) and the link. Where there is no share sheet it copies both.
- **Who sees what.** A player is sent on to the game in the app. Anyone else sees the invite page. An undecided account is not made a player by opening a link.
- **The invite page is public.** It shows the sport, title, time, place, level, number of players, status and the organizer's first name. It never shows players, notes, full names or the ids of people. `getGameInvite` names each field, and a test holds the whole list.
- **The way back.** "Request a spot" goes to sign-up, then "How will you use SQUAD?", then the game. "I have an account" goes to sign-in, then the game. The game travels as `next`, which is followed only to a page in `/app` on this site (`src/lib/auth/routing.ts`).
- A full, cancelled or started game says so and offers other games. A link to no game answers 404.
- Search engines are told not to index the page.
- `GET /api/v1/invites/:id` gives a native app the same data, without a session.

The page links to `/signin?next=` and `/signup?next=`, never straight into `/app`. The router fetches links ahead of time, and would keep the signed-out answer for after the sign-up.

`/g/*` is public but not excluded from the proxy, which refreshes the session there. Read without that, an expired session would be renewed without its new cookies being saved.

## Match poster

`/g/{game id}/poster` draws a 1200 by 630 picture for link previews: sport, level, title, date, time and place, in the sport's colors. It has no spot count, because chat apps keep a picture for days.

It is drawn by `next/og` with files in `src/components/invite/`: Montserrat 600 and 800 cut down to Latin, Azerbaijani and Cyrillic, the mark, and the sport icons as paths. Characters outside those fonts are dropped from the poster, because the renderer would otherwise download a font or picture for them.

## Saved sports

- "How will you use SQUAD?" offers the eight sports with none picked. Continue saves them, and Skip saves nothing. A failed save says so and never blocks Skip.
- The board's other two groups, "What you're here for" and "Your pace", are gone. They saved nothing, and nothing in the app would use the answers.
- Profile has a "Your sports" row to change them.
- They are in `client_sports` (migration 0011), private to the player. `GET` and `PATCH /api/v1/me/profile` have them as `sports`; a list that is sent replaces the saved one.
- `listOpenGames` takes several `sports`, and `getMySports` reads the saved ones, so Home shows the next games in them as "Games in your sports". Without a pick, or without a game in those sports, it shows "Open games soon" as before.

## To confirm

1. The place of a game is on the public page, with the name and address of a listed venue. The locked rule says only signed-in people see venues. The page shows none of the listing itself: no phone, price or link.
2. The organizer's first name is public to anyone with the link.
3. The two dropped question groups on "How will you use SQUAD?".
