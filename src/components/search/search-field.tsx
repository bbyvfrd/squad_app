"use client";

import { SEARCH_PATH } from "@/lib/search/address";
import { SearchBox } from "./search-box";
import { useTypedSearch } from "./use-typed-search";

export const SEARCH_LABEL = "Search games, venues and sports";

export function SearchField() {
  const { root, box } = useTypedSearch({ path: SEARCH_PATH, pages: ["games", "venues"] });
  return (
    <div ref={root} className="se-field">
      {/* ready to type in, except when someone comes back to their results */}
      <SearchBox
        {...box}
        label={SEARCH_LABEL}
        placeholder="Game, venue or sport"
        autoFocus={!box.text}
      />
    </div>
  );
}
