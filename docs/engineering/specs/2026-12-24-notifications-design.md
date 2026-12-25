# Notifications and reminders

**Status:** Built 2026-12-24, not released yet. The founder asked for the features an app like this needs, and this is one of them. The choices in section 2 were made while building; the founder can change any of them.
**Schema:** migration `0015_notifications.sql`, and [db-schema-and-backend-design.md](../db-schema-and-backend-design.md)
**Design:** not drawn. It uses the rows of the core loop screens and role tokens only; see the notes in the [core loop README](../../design/screens/core-loop/README.md).

## 1. Scope

**In:** a list of what happened in a player's games, a bell on Home with the unread count, reminders before a game, and the same messages on the phone or computer of anyone who turns them on.

**Out:** email, SMS, choosing which kinds to get, quiet hours, notifications for venue owners, live updates of an open list.

## 2. Decisions

| # | Decision |
| --- | --- |
| N1 | The organizer hears about a new request and about a confirmed player who leaves. A request taken back before it was answered is no news |
| N2 | A player hears that they were approved, declined or removed. Everyone with a request or a confirmed spot hears that a game was cancelled |
| N3 | Nobody is told about what they did themselves |
| N4 | Reminders go to everyone with a confirmed spot, organizer included: one within the last 24 hours and one within the last 2. Someone who got their spot inside that time isn't reminded by that one |
| N5 | A game that moves is reminded of again, at its new time |
| N6 | Opening the list marks everything in it as read. Answering a request marks its line as read too |
| N7 | The same thing again (a second request by the same player) moves its line to the top. It doesn't add a second one |
| N8 | The words are made from the game as it is now, so an old line never shows an old time. Only the kind is saved |
| N9 | Notifications on the device are off until the person turns them on, in the list. The app never asks on its own. Signing out turns them off |
| N10 | The list shows the latest 50. Lines are deleted after 60 days |
| N11 | The count on the bell is in ink. Terracotta stays with Create game, and a color would read as a status |

## 3. Adding one

`notify()` in `src/lib/notifications/notify.ts` is the only way to tell someone something. Call it inside the transaction of the change it is about, so that neither is saved without the other:

```ts
await notify(tx, { kind: "game_changed", to: await playersOf(tx, gameId, ["requested", "approved"]), gameId, actorId });
```

- `to` is one profile id or several. Repeats and the actor are dropped.
- `markRead(tx, { kind, of, gameId, actorId })` is for when someone deals with a thing without opening the list, such as an opened chat.
- A new kind needs its name in `types.ts`, its words in `text.ts` and its icon in `notification-row.tsx`. It needs no migration.
- `chat_message` is quiet. The phone hears of the first message only if it is still unread after ten seconds, and then of no other until that one is read. So nobody's phone buzzes for a chat they are reading, on that phone or on another device. For this an open chat calls `markRead` well within the ten seconds, and the route that sends a message allows for the wait with `maxDuration = 30`.

| Kind | To | Opens |
| --- | --- | --- |
| `spot_requested` | organizer | requests |
| `spot_approved`, `spot_declined`, `spot_removed` | player | game |
| `player_left` | organizer | game |
| `spot_opened` | organizer, when requests are waiting | requests |
| `game_changed`, `game_cancelled` | everyone with a request or a spot | game |
| `reminder_day`, `reminder_soon` | everyone with a spot | game |
| `chat_message` | the others in the chat | chat |

`spot_opened`, `game_changed` and `chat_message` are ready to use. Nothing sends them until editing, the waitlist and chat are merged.

## 4. How it reaches the phone

The app sends with Web Push, the browsers' own standard. It needs no account with anyone and costs nothing. Each browser's maker (Google, Apple, Mozilla, Microsoft) runs the service that delivers.

1. `notify()` saves the line with an empty `pushed_at`, and asks Next.js to run `deliverPushes()` after the response. The person who tapped never waits for it.
2. `deliverPushes()` claims lines by filling in `pushed_at` (`FOR UPDATE SKIP LOCKED`), then sends each to every device of its owner. Claiming first means that a crash loses a buzz where it would otherwise repeat one. The line stays in the list either way.
3. Anything already read, or more than an hour old, isn't sent. A message waits for a phone that is off for at most a day, and never past the start of the game.
4. When the push service says a device is gone (404 or 410), its row is deleted. That is also how turning it off works: the browser drops its subscription, and the next message finds out.
5. `public/sw.js` shows the message, sets the number on the app's icon, and opens the right screen on a tap. It caches nothing.

**The signing key.** The server makes its own key pair the first time someone turns notifications on, and keeps it in `push_keys`, a table with one row that no client role can read. There is no variable to set in any environment. Replacing the pair cuts off every device until it subscribes again.

**Addresses.** The server posts to the address a browser gives it, so `subscriptionSchema` accepts only the four push services. Any other address would let a caller point the server at something else.

**iPhone.** Safari allows this only for an app on the Home Screen, which needs the web app manifest. Until then the list says how to add it.

## 5. Reminders

The database calls `POST /api/jobs/reminders` every ten minutes. `scripts/schedule-reminders.mjs` sets that up with `pg_cron` and `pg_net`, and `deploy.yml` runs it after each deploy, so the job always has the current address. A run saves what is due, sends it, sends what an earlier request left behind, and deletes old lines.

- The endpoint is public, like `/api/health`. It takes no input, says nothing about anyone, and running it twice changes nothing. So there is no secret to set up.
- Each reminder's key holds the start time. That is what makes a second run harmless, and what makes a moved game count as new.
- It started out on GitHub's schedule. On the first night GitHub ran a ten minute schedule once in four hours, so `.github/workflows/reminders.yml` is now only a spare that runs about every hour.
- Home and the list save the person's own due reminders when they open, so the list is right even when neither runs. Only the buzz depends on the job.
- Locally nothing is scheduled. Send the request by hand to try it: `curl -X POST http://localhost:3000/api/jobs/reminders`.
- Any scheduler can take over: it only has to send that request.
- On staging, a request every ten minutes also keeps the free Supabase project from pausing.

## 6. API

| Method + path | Purpose |
| --- | --- |
| `GET /api/v1/me/notifications` | `{items, unread}`, newest first, at most 50 |
| `PATCH /api/v1/me/notifications` | `{id}` or `{upTo}` (a time): mark as read. Returns `{notifications: {unread}}` |
| `PUT /api/v1/me/push-key` | The public key a browser needs to subscribe |
| `PUT /api/v1/me/push-subscription` | Save this browser. At most 10 for each person; the oldest gives way |
| `POST /api/jobs/reminders` | The job. No sign-in |

A native app can use the first two as they are. Its own push needs an adapter beside `src/lib/push/web-push.ts`.
