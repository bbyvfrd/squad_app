import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/auth/update-session";

// Same transport facts the CSRF gate's mutationContext reads: a non-empty Bearer, and a
// Supabase SSR session cookie (`sb-<ref>-auth-token`, incl. its `.0`/`.1` chunks).
function hasBearer(request: NextRequest): boolean {
  return /^Bearer\s+\S+/i.test(request.headers.get("authorization") ?? "");
}

function hasAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some(({ name }) => /^sb-[^=;]*-auth-token/.test(name));
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Native transport: a Bearer with no auth cookie is not the proxy's to judge — it only
  // knows cookies. Let it through UNVERIFIED: every guarded /api handler calls
  // requireUser(req) first (gated by check:require-user), which verifies the Bearer
  // locally and never falls back to a cookie — so verifying here too would be redundant.
  // API paths only: page routes stay cookie-only (a browser navigation has no Bearer).
  if (pathname.startsWith("/api/") && hasBearer(request) && !hasAuthCookie(request)) {
    return NextResponse.next();
  }

  const { userId, response } = await updateSession(request);

  if (!userId) {
    // API routes are programmatic — answer with our error envelope, never an HTML redirect.
    if (pathname.startsWith("/api")) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Sign in to continue." } },
        { status: 401 },
      );
    }
    // Every page outside the two surfaces is public, so this one doesn't exist: let the
    // app answer 404 instead of asking for a sign-in that leads nowhere.
    if (!/^\/(app|venue)(\/|$)/.test(pathname)) return response;
    // Page routes — bounce to sign-in, preserving where the user was headed.
    const signin = new URL("/signin", request.url);
    signin.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(signin);
  }

  // Authenticated — return the refreshed response verbatim so cookies stay in sync.
  return response;
}

export const config = {
  // Guard /app/*, /venue/* and /api/v1/* resource routes only. Excludes static assets,
  // the public auth screens (/boot /welcome /signup /verify /intent /signin /forgot),
  // the root / (the leading `$` alternative rejects an empty post-slash remainder so
  // a cold-start visit to / reaches src/app/page.tsx's /boot redirect), and the public
  // auth/health ENDPOINTS — listed INDIVIDUALLY (not the whole /api/v1/auth prefix) so
  // a future authed endpoint isn't accidentally exempt.
  // /g/*, the public invite page, is NOT excluded: the proxy lets everyone through to it, but
  // has to refresh the session of someone who has one. Read there without that, an expired
  // session would be renewed without its new cookies being saved, and the person signed out
  // later.
  // Which side an account may use (/app or /venue) is decided by src/lib/auth/guards.ts:
  // the proxy only knows whether someone is signed in.
  // `missing` prefetch headers stop the proxy firing on router hover-prefetch.
  matcher: [
    {
      source:
        "/((?!$|_next/static|_next/image|favicon.ico|manifest.webmanifest|boot|welcome|signup|verify|intent|signin|forgot|api/v1/auth/signup|api/v1/auth/signin|api/v1/auth/signout|api/v1/auth/session|api/v1/auth/forgot|api/v1/auth/reset|api/v1/invites/|api/health|api/jobs/reminders|api/jobs/places|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
