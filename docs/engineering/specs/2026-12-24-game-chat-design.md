# Game Chat Design

**Status:** Built on 2026-12-24, not released yet. The founder asked for every feature this kind of app needs; the choices here are Claude's and the founder can change them.
**Implements:** "Chosen on 2026-12-24: game chat" in [decisions.md](../../product/decisions.md)
**Schema:** [db-schema-and-backend-design.md](../db-schema-and-backend-design.md), "Game chat" in section 3
**Depends on:** notifications (migration 0015), and reporting and blocking (migration 0018)

## 1. Scope

**In:** one group chat for each game, new messages without a reload, an unread count on the game page, removing a message, reporting one, a notification for new messages.

**Out:** private messages, photos and files, links that can be tapped, replies, reactions, editing a message, "seen" and "typing", muting a chat, an unread count on Home.

## 2. Who can do what

| Person | Read | Write | Remove |
| --- | --- | --- | --- |
| Organizer | yes | until it closes | any message |
| Player with a confirmed spot | yes, from the first message | until it closes | their own |
| Player who left or was removed | no | no | their own, through the API |
| Anyone else, a pending request included | no | no | no |

- The check runs on every request, so losing the spot closes the chat at the next look, within seconds.
- Opening the chat without a confirmed spot leads to the game page, which says where the person stands.
- The chat closes 24 hours after the game ends, or starts if it has no end time. A cancelled game is no exception: people still need to talk about it.
- Links are plain text. People here may be strangers, and a link is the usual way to cheat someone.

### Reporting and blocking

Someone else's message has a "..." button. It opens the same sheet as a player on the game page: "Report message" and "Block", and for the organizer "Remove message" too.

- A report keeps a copy of the text, read by the server and never taken from the browser. A message that was removed can still be reported by someone who has it on screen, so taking it down does not hide what it said.
- Blocking someone hides what they write in every game chat from the one who blocked: the messages, the unread count and the notifications. It hides nothing from the other person and does not tell them. Unblocking brings the messages back.
- The organizer still sees everything in their own game, also from someone they blocked, because nobody else can take a message down.
- Someone who blocks the organizer of a game they still have a spot in no longer sees the organizer's messages either.

## 3. Live messages

An open chat asks the server every 3 seconds for what changed after the last number it saw. After 2 quiet minutes it asks every 5 seconds, and in a hidden tab not at all. When nothing changed, that is one small query.

Why not a socket or a stream: Supabase Realtime needs the vendor's client and a session token in the browser, and both are ruled out ([architecture](../architecture.md)). A stream from our own server would hold one function open per reader. Asking again works the same on any host and for a native app. If chats get busy, a stream can replace it behind `src/components/chat/use-chat.ts` with the same numbers.

## 4. Sending

- A message shows at once as "Sending". If it fails it stays, with "Try again" and "Delete".
- The browser gives each message its id before sending, as an `Idempotency-Key`. A message whose answer got lost is therefore never there twice.
- Up to 1,000 characters, and up to 10 messages in 30 seconds from one person in one chat.
- Everyone else in the chat gets one notification per game, which stays one line until they read the chat. The phone is told after ten seconds, and only if the message is still unread, so it stays quiet for someone who has the chat open.

## 5. API

| Call | Answer |
| --- | --- |
| `GET /api/v1/games/:id/messages` | `{ messages, cursor, more, closed }`: the latest 50, oldest first |
| `GET ...?before=<seq>` | the 50 before that message |
| `GET ...?since=<cursor>` | what was added or removed since; give the new `cursor` back next time |
| `POST /api/v1/games/:id/messages` `{ body }` | 201 `{ message }`, or 200 if that key was already sent |
| `PUT /api/v1/games/:id/messages/read` `{ seq }` | `{ read: { seq } }` |
| `DELETE /api/v1/messages/:id` | 204 |
| `POST /api/v1/reports` with `messageId` | 201 `{ report }`; it belongs to account safety |

| Error | Status | When |
| --- | --- | --- |
| `NOT_IN_GAME` | 403 | no confirmed spot |
| `NOT_FOUND` | 404 | no such game, or a message this person may not remove or report |
| `CHAT_CLOSED` | 409 | writing after it closed |
| `TOO_FAST` | 429 | over the limit above |

## 6. Known limits

- A deleted account takes its messages along, but not the copy in a report. An open chat shows them until it is reopened.
- An open chat that belongs to someone who blocks a person elsewhere, on the game page of another tab for example, shows what is already on screen until it is reopened.
- The text of a removed message stays in the database, for reports. Nothing deletes it yet.
