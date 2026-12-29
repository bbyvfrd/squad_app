// src/lib/account/changes.ts
// What someone changes about their own sign-in. `user` MUST come from the verified session.
import "server-only";
import { getAuthProvider } from "@/lib/auth";
import { AuthError, isAuthError } from "@/lib/auth/errors";
import { forgetAttempts, takeAttempt } from "@/lib/auth/limits";
import type { AuthProvider, AuthUser } from "@/lib/auth/types";
import { removeSubscriptions } from "@/lib/notifications/subscriptions";
import { renewSessionWeb, updatePasswordWeb } from "@/lib/auth/web-session";

// How the request signed in. The web's session is in the cookies, which are ours to write.
// A native client holds its own and has to sign in again after a new password.
export type Transport = "web" | "native";

// Runs `change` once the password is right. The check opens a session of its own, which the
// change can use and which is closed again after it.
export async function withPassword<T>(
  user: AuthUser,
  password: string,
  change: (signedIn: AuthProvider) => Promise<T>,
): Promise<T> {
  await takeAttempt("password", user.id);
  const auth = await getAuthProvider();
  let id: string;
  try {
    id = (await auth.signIn(user.email, password)).user.id;
  } catch (err) {
    // 403, not 401: the person is signed in, only this answer was wrong
    if (isAuthError(err) && err.code === "INVALID_CREDENTIALS") {
      throw new AuthError("WRONG_PASSWORD", 403);
    }
    throw err;
  }
  try {
    // A token can carry an email that has moved to another account since.
    if (id !== user.id) throw new AuthError("WRONG_PASSWORD", 403);
    await forgetAttempts("password", user.id);
    return await change(auth);
  } finally {
    await auth.signOut("").catch(() => {}); // it may be gone already
  }
}

// Every other device is signed out, and gets no more notifications.
export async function changePassword(
  user: AuthUser,
  input: { currentPassword: string; newPassword: string },
  transport: Transport,
): Promise<void> {
  await withPassword(user, input.currentPassword, (auth) =>
    transport === "web"
      ? updatePasswordWeb(input.newPassword)
      : auth.updatePassword(input.newPassword),
  );
  await removeSubscriptions(user.id);
}

// Step one of a new email: the password, then a code to the new address.
export async function startEmailChange(
  user: AuthUser,
  input: { email: string; password: string },
): Promise<void> {
  if (input.email.toLowerCase() === user.email.toLowerCase()) {
    throw new AuthError("SAME_EMAIL", 422);
  }
  await takeAttempt("emailChange", user.id);
  await withPassword(user, input.password, (auth) => auth.sendEmailChange(input.email));
}

// Step two: the code. The old address gets an email that says so (supabase/templates).
export async function finishEmailChange(
  user: AuthUser,
  input: { email: string; code: string },
  transport: Transport,
): Promise<AuthUser> {
  await takeAttempt("emailCode", user.id);
  const auth = await getAuthProvider();
  const changed = await auth.confirmEmail(input.email, input.code);
  await auth.signOut("").catch(() => {}); // the code opened a session of its own
  if (changed.id !== user.id) throw new AuthError("INVALID_CODE", 400);
  await forgetAttempts("emailCode", user.id);
  // The change is made. If this fails, the old address shows until the session renews itself.
  if (transport === "web") await renewSessionWeb().catch(() => {});
  return changed;
}
