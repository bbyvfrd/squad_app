// src/lib/ui/list-return.ts
// Which screen an item was opened from, so that Back can return to it with its filters. It is
// kept in this tab, not in the item's address: it lasts through a reload, and a shared link
// doesn't carry it. Browser only.

// The screens Back may lead to. A new one is added here.
const LISTS = ["/app", "/app/games", "/app/venues", "/app/search", "/app/profile"];
const KEY = "squad:return";

// `item` is the item's path, `list` the list's path and query.
export function rememberList(item: string, list: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ item, list }));
  } catch {} // storage can be off or full: Back leads to the plain list
}

export function forgetList() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

// Only an address of a list in this app comes back.
export function listBehind(item: string): string | null {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (!saved || typeof saved !== "object" || !("item" in saved) || !("list" in saved))
      return null;
    if (saved.item !== item || typeof saved.list !== "string") return null;
    const { origin, pathname, search } = new URL(saved.list, location.origin);
    return origin === location.origin && LISTS.includes(pathname) ? pathname + search : null;
  } catch {
    return null;
  }
}
