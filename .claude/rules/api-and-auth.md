---
paths:
  - "src/app/api/**/*"
  - "src/app/(auth)/**/*"
  - "src/components/auth/**/*"
  - "src/lib/account/**/*"
  - "src/lib/api/**/*"
  - "src/lib/auth/**/*"
  - "src/proxy.ts"
---

# API and auth

## Every `/api/v1` handler

- A guarded handler starts with `await requireUser(req)`. The proxy lets a request with a Bearer token and no auth cookie through unverified, so this call is the only check. CI: `check:require-user`.
- Every mutation runs `assertBrowserMutation`, which checks the origin and the `x-squad-csrf` header and fails closed. CI: `check:csrf`.
- Check ownership in the query. RLS does nothing over the Drizzle connection, which is the database owner.
- Never log a caught error, request or body, only the event, code and request ID. CI: `check:auth-logging` covers `api/v1/auth`.
- GET handlers don't write. `ensureClientProfile` runs in `requirePlayer`, which the `/app` layout and pages await, and in core-loop writes, never in a GET handler.

## Sessions

- `getCurrentUser(req?)` is the one resolver. It reads the httpOnly cookie (web) or `Authorization: Bearer` (native) and verifies locally.
- Tokens never appear in a response body, and there is no `/refresh` endpoint. Native clients will get their own Supabase session.
- With "Stay signed in" off, `squad-session-only` stands beside the session's cookies. Every renewal looks at it, so that the session still ends with the browser.
- `@supabase/ssr` is imported only in `server-client.ts`, `update-session.ts` and `session.ts` under `src/lib/auth/`, each marked `server-only`. The browser never imports `@supabase/*`; screens call `src/lib/auth/client.ts`.
- Route guarding is in `src/proxy.ts` (Next 16 renamed middleware to proxy). Public endpoints are listed there one by one, so a new one must be added by name. The proxy only knows whether someone is signed in. An account is a player or a venue, never both (`src/lib/auth/account.ts`), and the guards in `src/lib/auth/guards.ts` send each to its own side.
- Every page under `/app` and `/venue` starts with `await requirePlayer()`, `requireOwner()` or `requireUndecided()`. The layouts run the same guard but don't wait for it, because a `loading.tsx` shows nothing while a layout above it waits. So the page's own call is what keeps its content back. `layout.test.tsx` and `layouts.test.tsx` check every page.

- `OwnerGoesHome` in the `(auth)` layout sends a venue account home from the sign-up screens. A new one of those that such an account has no use for goes in its `NOT_FOR_OWNERS`.
- After signing in or up, open `/app` or `/venue` as a new page (`useLeave`), never with `router.push`. After a sign-out the router still holds `/app`'s answer to a stranger, a redirect to `/signin`, and would follow it.

## Keys and addresses

- Supabase limits sign-ups, logins, codes and session renewals by address, and sees only our server's. Every auth client that acts for a person takes its key and headers from `connection()` (`src/lib/auth/connection.ts`), which passes the person's address on. Without that they all share one allowance.
- It works only with a new secret key (`sb_secret_...`) in `SUPABASE_SERVICE_ROLE_KEY` and address forwarding turned on in the project (`infra/terraform/README.md`). Otherwise the publishable key is used and the allowance is shared again.
- That key skips every policy. Besides `connection()`, only the `AccountAdmin` adapter (closing a deleted account) and `src/lib/storage/` use it. A captcha check in Supabase would be skipped for requests that carry it.

## Account changes

- Changing the email or password and deleting the account ask for the password again. Put the check through `withPassword` in `src/lib/account/changes.ts`, which limits the guesses.
- Anything guessable, that sends an email or that makes someone else's phone buzz takes a `takeAttempt` (`src/lib/auth/limits.ts`) before it runs.
- A new password signs out the other devices, so it also ends their notifications (`removeSubscriptions`). The browser in hand then sends its own again with `renew`.
- A person's name is always a `personName` (`src/lib/auth/schemas.ts`): it has a longest length and no invisible characters.
- `forgot` never says whether an account exists, by its answer or its timing.
- The right reset code doesn't sign in. It sets `squad-reset`, a 15-minute httpOnly cookie, which `resetPasswordWeb` takes only for a session that an emailed code began.
- A deleted account keeps its `profiles` row with `deleted_at`. Its access token can still verify for a while, so `getAccountType` and the page guards refuse it. Don't read `account_type` any other way.
- New personal data on an account must also be cleared in `forget` in `src/lib/account/delete.ts`.

## Current state

- Only email and password work, with a reset by emailed code (`/forgot`). Phone OTP and OAuth have UI in the repo (`MethodTabs`, `PhoneField`, `SocialRow`, `/verify`) but stay unlinked until they have a backend.
- A hosted project sends emails to its own team only until it has an SMTP service (`infra/terraform/README.md`).
- Email confirmation is off for the demo and must be turned back on before public launch.
- Auth and first-run screens live in `src/app/(auth)/` and are light-only.
