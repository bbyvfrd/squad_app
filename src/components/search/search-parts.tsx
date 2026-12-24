import { Icon } from "@/components/ui/icon";
import { Link } from "@/components/ui/link";
import { SportChip, SportGlyph } from "@/components/ui/sport-chip";
import { gamesHref } from "@/lib/booking/filters";
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { SEARCH_PATH } from "@/lib/search/address";
import { sportLabel } from "@/lib/ui/mappings";

// Looks like the search box, and opens it: Home's way into search.
export function SearchLink() {
  return (
    <Link href={SEARCH_PATH} className="v1-input se-link">
      <Icon name="search" size={20} className="v1-input-ic" />
      <span className="truncate">Search games, venues and sports</span>
    </Link>
  );
}

// The search screen before anything is typed.
export function SearchStart() {
  return (
    <>
      <div className="v1-listhead">
        <h2 className="v1-listhead-title">Sports</h2>
      </div>
      <nav className="v1-sportgrid" aria-label="Browse by sport">
        {SPORT_KEYS.map((sport) => (
          <Link
            key={sport}
            href={gamesHref({ sport })}
            className="v1-sporttile"
            aria-label={sportLabel(sport)}
          >
            <SportChip sport={sport} className="v1-sporttile-ic" />
            <span className="v1-sporttile-nm">{sportLabel(sport)}</span>
          </Link>
        ))}
      </nav>
      <PeopleNote />
    </>
  );
}

export const PeopleNote = () => (
  <p className="vv-note se-people">
    <Icon name="lock" size={20} />
    <span>People can&apos;t be searched. Search finds games, venues and sports only.</span>
  </p>
);

export function SportResult({ sport }: { sport: SportKey }) {
  return (
    <Link href={gamesHref({ sport })} className="v1-opt">
      <SportGlyph sport={sport} size={24} className="se-sport" />
      <span className="v1-opt-title">{sportLabel(sport)} games</span>
      <Icon name="chevron_right" size={20} className="v1-row-go" />
    </Link>
  );
}
