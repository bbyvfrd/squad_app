// src/lib/search/address.ts
// The search screen's address: the text, and how many results each group shows. Going back
// to it, or opening it again, gives the same results. Pure.
import { listHref, oneParam } from "@/lib/ui/list-url";
import { searchText } from "./text";

export const SEARCH_PATH = "/app/search";
export const GROUP_STEP = 5; // results a group starts with, and Show more adds
export const GROUP_MAX = 50;

export type Search = { q?: string; games: number; venues: number };

// Anything Show more doesn't lead to counts as the first five.
function shown(value: string | undefined): number {
  const n = /^\d{1,2}$/.test(value ?? "") ? Number(value) : 0;
  return n >= GROUP_STEP && n <= GROUP_MAX && n % GROUP_STEP === 0 ? n : GROUP_STEP;
}

export const readSearch = (params: URLSearchParams): Search => ({
  q: searchText(oneParam(params, "q")),
  games: shown(oneParam(params, "games")),
  venues: shown(oneParam(params, "venues")),
});

const more = (n: number) => (n > GROUP_STEP ? String(n) : undefined);

export const searchHref = ({ q, games, venues }: Search): string =>
  listHref(SEARCH_PATH, { q, games: more(games), venues: more(venues) });
