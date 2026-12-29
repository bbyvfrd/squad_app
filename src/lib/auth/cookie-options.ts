import { config } from "@/lib/config";

// The single shared cookie-options object. @supabase/ssr's DEFAULT_COOKIE_OPTIONS
// is { httpOnly: false, sameSite: "lax", maxAge: 400 days } — we must NEVER rely on
// that. This is passed as `cookieOptions` to every writeable createServerClient AND
// re-applied per-cookie inside setAll, so supabase-js can't silently drop a flag.
// maxAge is intentionally absent here: it is decided per-call by the remember toggle
// (persistent cookie → REMEMBER_MAX_AGE; session cookie → no maxAge).
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: config.nodeEnv === "production",
  sameSite: "lax" as const,
  path: "/",
  domain: config.authCookieDomain, // undefined → host-only for the demo
};

// 30-day persistent window (≈ refresh-token lifetime; see token-lifecycle spec §9).
// Scoped to the refresh-token lifetime, NOT the @supabase/ssr 400-day default.
export const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30;

// There when "Stay signed in" was off. The session's own cookies are written again with every
// renewal, about once an hour, and this says that they must still end with the browser.
export const SESSION_ONLY_COOKIE = "squad-session-only";

// Between the code of a forgotten password and the new password. Only those two endpoints
// get this cookie.
export const RESET_COOKIE = "squad-reset";
export const RESET_MAX_AGE = 60 * 15;
export const RESET_COOKIE_OPTIONS = {
  ...SESSION_COOKIE_OPTIONS,
  sameSite: "strict" as const,
  path: "/api/v1/auth/reset",
  maxAge: RESET_MAX_AGE,
};
