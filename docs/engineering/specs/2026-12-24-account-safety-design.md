# Account safety

**Status:** Built 2026-12-24. The founder asked for the features this kind of app needs and left the choices to the build. The choices under "To confirm" are waiting for the founder's review.
**Builds on:** the [auth backend spec](2026-06-14-auth-backend-design.md), the [core loop spec](2026-10-05-core-loop-design.md) and the [invite link spec](2026-12-24-invite-link-and-sports-design.md).
**Screens:** not drawn. The reset uses the parts of sign-in and of the code screen (artboard 07). The rest uses Profile's rows and sheets.

## Forgotten password

- "Forgot password?" on sign-in opens `/forgot`: the email, then a six-digit code, then a new password, each on its own screen. Saving the password also signs in and goes on to the page the person wanted.
- The code is checked before the new password is asked for (the founder's change, 2026-12-25). The right one gives this browser 15 minutes, in a cookie that only `/api/v1/auth/reset` gets. Until the password is saved nobody is signed in and nothing has changed, and a password that is refused can be changed right there.
- A code and not a link, because a link opens in the phone's default browser, which may not be the one they were using, and because mail scanners open links and use them up.
- The screen never says whether an account has the address. The server answers before it sends.
- The code works for one hour and five guesses. Another can be sent after a minute, five an hour.
- Every other device is signed out, and gets no more notifications.

## Account and security

A page for players (`/app/account`, from Profile) and for venues (`/venue/account`, from the Account sheet).

- **Email.** The password and the new address, which gets a code. The email changes when the code is typed, so a typing mistake can't lock anyone out. The old address is told.
- **Password.** The current one and a new one. Other devices are signed out and get no more notifications, and an email says that it changed.
- **Blocked players.** The list, each with Unblock. Players only.
- **Delete account.** Asks for the password and lists what will happen.

Ten wrong passwords in 15 minutes stop all three for the rest of that time.

## Deleting an account

It happens at once and can't be undone.

| What | Happens |
| --- | --- |
| Upcoming games they organize | cancelled, as if they had tapped Cancel game |
| Spots and requests in other games | cancelled, so the spot is free again |
| Games already played | stay for the other players, organized by "Deleted account", without notes |
| Name, photo, avatar, city, levels, sports, blocks, notes sent with a request | deleted |
| Email and password | deleted. The same email can sign up again as a new account |
| A venue's listings | taken down. Phone, description and business details are deleted. Games planned there keep the place |
| Reports by or about them | stay, or deleting an account would be a way to get rid of them |

## Blocking

- Someone blocks a player from their name in a game, from the organizer's card or from Manage requests.
- Neither sees the other's games in the lists, can open them or can ask to play. The answer is "not found", never that there is a block. Nobody is told that they were blocked.
- The blocked player loses any spot or request in the blocker's upcoming games. They get the usual notice that they are out, and the game is then hidden from them too, also in My games.
- A spot the blocker has in the other's game stays, until they leave it. They would otherwise lose a game over a tap.
- Both can still be in someone else's game. SQUAD doesn't decide for that organizer.
- The invite page of a game is public and doesn't know who is looking, so it still opens. Asking to play from it doesn't work.

## Reporting

- The same menu has Report: one of five reasons, and details, which "Something else" needs.
- A report keeps who, about whom, the game, and for a chat message its text at that moment. At most 20 a day from one person.
- Nothing happens by itself. There is no admin screen, so the founder reads the reports with `scripts/list-reports.mjs` ([how](../architecture.md#founder-scripts-plan-10)). No one is alerted to a new one.
- Game chat uses the same sheet and table, by giving `PersonSheet` the message's id.

## Before it works on a hosted project

- **Emails.** Supabase's built-in sender only reaches the project's own team. The project needs an SMTP service and a sender address on a domain of ours: `TF_VAR_smtp` in the [Terraform README](../../../infra/terraform/README.md#email). Until then the forgotten password and the email change send nothing to users. The rest works.
- Email confirmation at sign-up stays off, as decided. Turning it on is still part of the public launch.

## To confirm

1. Deleting an account cancels the games the person organizes. The other choice is handing them to another player, which the app can't do yet.
2. Past games stay, under "Deleted account".
3. Reports outlive the account of the person who is reported, with the text of the message.
4. The five reasons: rude or threatening, unsafe behavior at a game, not who they say they are, spam or advertising, something else.
5. Who reads the reports, how often, and what happens to someone who is reported a lot. The app can't suspend an account.
6. Blocking hides games both ways and removes the blocked player from the blocker's upcoming games.
