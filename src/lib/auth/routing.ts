// Where an account belongs (venues spec §3). Pure and browser-safe.
import type { AccountType } from "./types";

export function homeFor(type: AccountType | null): "/app" | "/venue" | "/intent" {
  if (type === "player") return "/app";
  if (type === "venue") return "/venue";
  return "/intent"; // undecided: choose there
}

// `next` is the page someone was on their way to: the one the proxy sent a signed-out visitor
// from, or the game of an invite link. Anyone can put anything in a link, so it is followed
// only when, resolved as a browser would resolve it, it is a page on this site and on `side`.
function pageOn(side: "/app" | "/venue", next: string | null): string | null {
  const base = "http://squad.invalid";
  if (!next || !URL.canParse(next, base)) return null;
  const url = new URL(next, base);
  const own = url.pathname === side || url.pathname.startsWith(`${side}/`);
  return url.origin === base && own ? `${url.pathname}${url.search}` : null;
}

export function afterSignIn(type: AccountType | null, next: string | null): string {
  const home = homeFor(type);
  return home === "/intent" ? intentPath(next) : (pageOn(home, next) ?? home);
}

// After "How will you use SQUAD?", which makes the account a player.
export const afterIntent = (next: string | null): string => pageOn("/app", next) ?? "/app";

// The sign-up steps carry a player's page along to the end, and so does Back between them.
export function withNext(
  path: "/welcome" | "/signup" | "/signin" | "/intent" | "/forgot" | "/venue/setup",
  next: string | null,
): string {
  const page = pageOn("/app", next);
  return page ? `${path}?next=${encodeURIComponent(page)}` : path;
}
export const intentPath = (next: string | null): string => withNext("/intent", next);
