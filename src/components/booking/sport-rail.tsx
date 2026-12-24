import { Link } from "@/components/ui/link";
import { SportChip } from "@/components/ui/sport-chip";
import { gamesHref } from "@/lib/booking/filters";
import { SPORT_KEYS } from "@/lib/booking/types";
import { sportShortLabel } from "@/lib/ui/mappings";

// Home's row of sports (HomeActive in design/screens/core-loop/screens-home.jsx). It needs
// no data, so Home's placeholder shows the real one.
export function SportRail() {
  return (
    <nav className="hm-srail" aria-label="Browse by sport">
      {SPORT_KEYS.map((k) => (
        <Link
          key={k}
          href={gamesHref({ sport: k })}
          className="hm-sport"
          aria-label={sportShortLabel(k)}
        >
          <SportChip sport={k} className="hm-sport-ic" />
          <span className="hm-sport-name">{sportShortLabel(k)}</span>
        </Link>
      ))}
    </nav>
  );
}
