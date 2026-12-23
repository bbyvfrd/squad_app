// Where an account belongs (venues spec §3). Pure and browser-safe.
import type { AccountType } from "./types";

export function homeFor(type: AccountType | null): "/app" | "/venue" | "/intent" {
  if (type === "player") return "/app";
  if (type === "venue") return "/venue";
  return "/intent"; // undecided: choose there
}

// `next` is the page the proxy sent a signed-out visitor from. Anyone can put anything in
// a link, so it is followed only when, resolved as a browser would resolve it, it is a
// page on this site and on the visitor's own side.
export function afterSignIn(type: AccountType | null, next: string | null): string {
  const home = homeFor(type);
  if (type === null || !next) return home;
  const base = "http://squad.invalid";
  if (!URL.canParse(next, base)) return home;
  const url = new URL(next, base);
  const own = url.pathname === home || url.pathname.startsWith(`${home}/`);
  return url.origin === base && own ? `${url.pathname}${url.search}` : home;
}
