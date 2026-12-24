import "server-only";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "./server-client";
import { AuthError, mapSupabaseError } from "./errors";
import type { AuthUser } from "./types";
import type { ResetInput, SignupInput, SigninInput } from "./schemas";

/**
 * The web cookie-session adapter. Route handlers call these (never supabase-js) so
 * no vendor client or vendor error escapes `lib/auth`. Each function creates the
 * cookie-bound ssr client (which writes/clears the httpOnly session cookies via its
 * `setAll`), calls supabase-js, translates errors via `mapSupabaseError`, and returns
 * our `AuthUser`. No token is ever returned — tokens live only in the cookies (§3).
 */

export async function signUpWeb(input: SignupInput): Promise<AuthUser> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    // Feeds private.handle_new_user(): full_name (NOT NULL) + optional display_name.
    options: { data: { full_name: input.fullName, display_name: input.displayName ?? null } },
  });
  if (error) throw mapSupabaseError(error);
  if (!data.user) throw new AuthError("UNEXPECTED", 500);
  return { id: data.user.id, email: data.user.email ?? input.email };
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
  const supabase = await createSupabaseServerClient(input.remember ?? true);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (error) throw mapSupabaseError(error);
  if (!data.user) throw new AuthError("UNEXPECTED", 500);
  return { id: data.user.id, email: data.user.email ?? input.email };
}

export async function signOutWeb(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  // scope:"local" = single-device; the supabase-js default is global (§3, §14).
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw mapSupabaseError(error);
}

// A forgotten password: the emailed code signs in, the new password is saved, and every
// other session ends. All or nothing: without the new password the person is not signed in.
// It doesn't clear the cookies first, as sign-in does. The code of a second tap is used up, and
// that tap would sign out whoever the first one signed in. A session that was here is
// replaced: @supabase/ssr drops the old one's cookies when it writes the new ones.
export async function resetPasswordWeb(input: ResetInput): Promise<AuthUser> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email: input.email,
    token: input.code,
    type: "recovery",
  });
  if (error) throw mapSupabaseError(error);
  if (!data.user) throw new AuthError("UNEXPECTED", 500);
  const saved = await supabase.auth.updateUser({ password: input.password });
  const refused = saved.error ? mapSupabaseError(saved.error) : null;
  // The same password again is fine here: now they know it.
  if (refused && refused.code !== "SAME_PASSWORD") {
    await supabase.auth.signOut({ scope: "local" });
    throw refused;
  }
  // Supabase does this itself for a new password, but not when it was the same one.
  if (refused) await supabase.auth.signOut({ scope: "others" });
  return { id: data.user.id, email: data.user.email ?? input.email };
}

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
