---
paths:
  - "src/app/api/**/*"
  - "src/app/(auth)/**/*"
  - "src/components/auth/**/*"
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
- GET handlers don't write. `ensureClientProfile` runs in the `/app` layout and in core-loop writes, never in a GET.

## Sessions

- `getCurrentUser(req?)` is the one resolver. It reads the httpOnly cookie (web) or `Authorization: Bearer` (native) and verifies locally.
- Tokens never appear in a response body, and there is no `/refresh` endpoint. Native clients will get their own Supabase session.
- `@supabase/ssr` is imported only in `server-client.ts`, `update-session.ts` and `session.ts` under `src/lib/auth/`, each marked `server-only`. The browser never imports `@supabase/*`; screens call `src/lib/auth/client.ts`.
- Route guarding is in `src/proxy.ts` (Next 16 renamed middleware to proxy). Public endpoints are listed there one by one, so a new one must be added by name. The proxy only knows whether someone is signed in. An account is a player or a venue, never both (`src/lib/auth/account.ts`), and the `/app` and `/venue` layouts send each to its own side.

## Current state

- Only email and password work. Phone OTP, OAuth and password reset have UI in the repo (`MethodTabs`, `PhoneField`, `SocialRow`, `/verify`, `/forgot`) but stay unlinked until they have a backend.
- Email confirmation is off for the demo and must be turned back on before public launch.
- Auth and first-run screens live in `src/app/(auth)/` and are light-only.
