import "server-only";
import { cookies } from "next/headers";
import { config } from "@/lib/config";
import {
  RESET_COOKIE,
  RESET_COOKIE_OPTIONS,
  RESET_MAX_AGE,
  SESSION_COOKIE_OPTIONS,
  SESSION_ONLY_COOKIE,
} from "./cookie-options";
import { connection } from "./connection";
import { createSupabaseServerClient } from "./server-client";
import { AuthError, mapSupabaseError } from "./errors";
import { createServerSideClient } from "./supabase";
import type { AuthUser } from "./types";
import type { ResetCodeInput, SignupInput, SigninInput } from "./schemas";

/**
 * The web cookie-session adapter. Route handlers call these (never supabase-js) so
 * no vendor client or vendor error escapes `lib/auth`. Each function creates the
 * cookie-bound ssr client (which writes/clears the httpOnly session cookies via its
 * `setAll`), calls supabase-js, translates errors via `mapSupabaseError`, and returns
 * our `AuthUser`. No token is ever returned — tokens live only in the cookies (§3).
 */

export async function signUpWeb(input: SignupInput): Promise<AuthUser> {
  const supabase = await createSupabaseServerClient(true);
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    // Feeds private.handle_new_user(): full_name (NOT NULL) + optional display_name.
    options: { data: { full_name: input.fullName, display_name: input.displayName ?? null } },
  });
  if (error) throw mapSupabaseError(error);
  if (!data.user) throw new AuthError("UNEXPECTED", 500);
  await keepChoice(true);
  return { id: data.user.id, email: data.user.email ?? input.email };
}

// Whether the session outlives the browser. Every later renewal goes by it.
async function keepChoice(remember: boolean): Promise<void> {
  const store = await cookies();
  if (!remember) store.set(SESSION_ONLY_COOKIE, "1", SESSION_COOKIE_OPTIONS);
  else if (store.has(SESSION_ONLY_COOKIE)) {
    store.set(SESSION_ONLY_COOKIE, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
  }
}

// Anti session-fixation (§3): drop any stale sb-* chunks BEFORE a sign-in writes, so a
// pre-seeded cookie can't survive into the new session. supabase-js will write the fresh
// chunks via setAll; we only clear what's already there. Wrapped in try/catch because
// cookies() can be read-only in some contexts. A deleted account's session ends this way too:
// there is nothing left on the server to sign out of.
export async function clearSessionCookies(): Promise<void> {
  try {
    const store = await cookies();
    store
      .getAll()
      .filter((c) => c.name.startsWith("sb-"))
      .forEach((c) => store.delete(c.name));
  } catch {
    // No writable cookie store (e.g. server-component render) — the proxy and the
    // subsequent setAll still produce a correct session; clearing is best-effort.
  }
}

export async function signInWeb(input: SigninInput): Promise<AuthUser> {
  await clearSessionCookies();
  // remember selects persistent (maxAge) vs session cookie — see server-client.ts.
  const remember = input.remember ?? true;
  const supabase = await createSupabaseServerClient(remember);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (error) throw mapSupabaseError(error);
  if (!data.user) throw new AuthError("UNEXPECTED", 500);
  await keepChoice(remember);
  return { id: data.user.id, email: data.user.email ?? input.email };
}

export async function signOutWeb(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  // scope:"local" = single-device; the supabase-js default is global (§3, §14).
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw mapSupabaseError(error);
}

// A forgotten password, in two steps: the emailed code, then the new password. Supabase signs in
// with the code, but this browser doesn't get that session yet, only a cookie to go on with. So
// someone who stops here is not signed in, and whoever was signed in here still is.
export async function checkResetCodeWeb({ email, code }: ResetCodeInput): Promise<void> {
  const supabase = await resetClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token: code,
    type: "recovery",
  });
  if (error) throw mapSupabaseError(error);
  if (!data.session) throw new AuthError("UNEXPECTED", 500);
  await keepReset(data.session.refresh_token);
}

// Saves the new password, signs in and ends every other session. A password that Supabase
// refuses can be tried again with the same cookie. So can the same one, on a second tap: Supabase
// takes a renewed token once more for ten seconds.
export async function resetPasswordWeb(password: string): Promise<AuthUser> {
  const store = await cookies();
  const token = store.get(RESET_COOKIE)?.value;
  if (!token) throw new AuthError("RESET_EXPIRED", 400);
  const supabase = await resetClient();
  const { data, error } = await supabase.auth.refreshSession({ refresh_token: token });
  if (error) {
    const refused = mapSupabaseError(error);
    const down = refused.status >= 500 || refused.code === "RATE_LIMITED";
    throw down ? refused : new AuthError("RESET_EXPIRED", 400);
  }
  const { session } = data;
  if (!session) throw new AuthError("UNEXPECTED", 500);
  await keepReset(session.refresh_token); // the one before it is used up
  // The browser's word isn't enough for the time limit, nor for how the session began: with one
  // that a password began, this would change the password without asking for it.
  const { data: verified } = await supabase.auth.getClaims(session.access_token);
  const oldest = Date.now() / 1000 - RESET_MAX_AGE;
  const byCode = verified?.claims.amr?.some(
    (how) => typeof how === "object" && how.method === "otp" && how.timestamp > oldest,
  );
  if (!byCode) throw new AuthError("RESET_EXPIRED", 400);

  const saved = await supabase.auth.updateUser({ password });
  const refused = saved.error ? mapSupabaseError(saved.error) : null;
  // The same password again is fine here: now they know it.
  if (refused && refused.code !== "SAME_PASSWORD") throw refused;
  // Supabase does this itself for a new password, but not when it was the same one.
  if (refused) await supabase.auth.signOut({ scope: "others" });

  // A session that was here is replaced: @supabase/ssr drops the old one's cookies.
  const web = await createSupabaseServerClient();
  const signedIn = await web.auth.setSession(session);
  if (signedIn.error) throw mapSupabaseError(signedIn.error);
  store.set(RESET_COOKIE, "", { ...RESET_COOKIE_OPTIONS, maxAge: 0 });
  return { id: session.user.id, email: session.user.email ?? "" };
}

const resetClient = async () => createServerSideClient(config.supabaseUrl, await connection());

const keepReset = async (token: string) =>
  void (await cookies()).set(RESET_COOKIE, token, RESET_COOKIE_OPTIONS);

// Changes the password of the session in the cookies, which stays; every other one ends.
export async function updatePasswordWeb(password: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw mapSupabaseError(error);
}

// Renews the session in the cookies, so that it carries the account's new email.
export async function renewSessionWeb(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.refreshSession();
  if (error) throw mapSupabaseError(error);
}
