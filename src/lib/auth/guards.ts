import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAccountType } from "./account";
import { ensureClientProfile } from "./bootstrap";
import { isAuthError } from "./errors";
import { homeFor } from "./routing";
import { getCurrentUser } from "./session";
import type { AccountType, AuthUser } from "./types";

// The account was deleted on another device: its session here is over too.
function leaveIfDeleted(err: unknown): void {
  if (isAuthError(err) && err.code === "UNAUTHORIZED") redirect("/signin");
}

async function typeOf(user: AuthUser): Promise<AccountType | null> {
  try {
    return await getAccountType(user.id);
  } catch (err) {
    leaveIfDeleted(err);
    throw err;
  }
}

// Who may see a page. The proxy knows whether someone is signed in, not what their account
// is for. Every page and every layout that reads data awaits its side's guard first: the
// layouts don't hold their pages back, so that a placeholder shows at once. `cache` makes
// the layout and the page of one request share one check.

// For /app. Also the place where the client-surface marker is created, which makes an
// undecided account a player, so it comes before anything that needs one. The id comes from
// the verified session, never request input (auth spec §5, §8).
export const requirePlayer = cache(async (): Promise<AuthUser> => {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  try {
    await ensureClientProfile(user.id);
  } catch (err) {
    if (isAuthError(err) && err.code === "WRONG_ACCOUNT_TYPE") redirect("/venue");
    leaveIfDeleted(err);
    throw err;
  }
  return user;
});

// For the owner's pages: venue accounts only.
export const requireOwner = cache(async (): Promise<AuthUser> => {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const type = await typeOf(user);
  if (type === null) redirect("/venue/setup");
  if (type !== "venue") redirect(homeFor(type));
  return user;
});

// For venue setup: only an account that has not chosen yet. It changes nothing: the account
// becomes a venue when setup is saved, so Back undoes an accidental tap.
export const requireUndecided = cache(async (): Promise<AuthUser> => {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const type = await typeOf(user);
  if (type !== null) redirect(homeFor(type));
  return user;
});
