// src/lib/ui/list-return.ts
// The way to the item on screen: the list it began at, with its filters, then each item opened
// from the one before. Back follows it. It is kept in this tab, not in the items' addresses:
// it lasts through a reload, and a shared link doesn't carry it. Browser only.

// The screens Back may lead to besides an item. A new one is added here.
const LISTS = [
  "/app",
  "/app/games",
  "/app/my-games",
  "/app/venues",
  "/app/search",
  "/app/profile",
  "/app/notifications",
];
const ITEM = /^\/app\/(games|venues)\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const KEY = "squad:return";

function readWay(): string[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return Array.isArray(saved) && saved.every((v) => typeof v === "string") ? saved : [];
  } catch {
    return [];
  }
}

const placeOf = (path: string, way: string[]) => way.findIndex((v) => v.split("?")[0] === path);

// `item` is the opened item's path, `from` the path and query of the page it was opened on.
export function rememberOpening(item: string, from: string) {
  const way = readWay();
  const at = placeOf(from.split("?")[0], way);
  const known = placeOf(item, way);
  // An item already on the way keeps its place, or Back would go round between two of them.
  if (known >= 0 && (at < 0 || known <= at)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...way.slice(0, Math.max(at, 0)), from, item]));
  } catch {} // storage can be off or full: Back leads to the plain list
}

export function forgetWay() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

// What `item` was opened from. Only an address of a list or an item in this app comes back.
export function pageBehind(item: string): string | null {
  const way = readWay();
  const before = way[placeOf(item, way) - 1];
  if (!before) return null;
  try {
    const { origin, pathname, search } = new URL(before, location.origin);
    if (origin !== location.origin) return null;
    return LISTS.includes(pathname) || ITEM.test(pathname) ? pathname + search : null;
  } catch {
    return null;
  }
}
