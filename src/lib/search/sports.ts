// src/lib/search/sports.ts
// The sports whose name is being typed (discovery spec, S7). Pure.
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { sportLabel } from "@/lib/ui/mappings";
import { foldSearch } from "./fold";

// From two letters on, at the start of the name or of a word in it.
export function sportsNamed(text: string): SportKey[] {
  const typed = foldSearch(text.trim());
  if (typed.length < 2) return [];
  return SPORT_KEYS.filter((key) => ` ${foldSearch(sportLabel(key))}`.includes(` ${typed}`));
}
