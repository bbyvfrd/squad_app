import { ChipLink } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { sportIcon, sportLabel } from "@/lib/ui/mappings";

// The sport filter rail (Chips in design/screens/core-loop/screens-games.jsx), shown in
// every state of the Games and Venues lists. No active sport = All.
export function SportChips({
  active,
  basePath = "/app/games",
  keep = {},
}: {
  active?: SportKey;
  basePath?: string;
  keep?: Record<string, string | undefined>; // the list's filters; its sport is replaced
}) {
  const href = (sport?: SportKey) => {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries({ ...keep, sport })) {
      if (value) query.set(name, value);
    }
    return query.size ? `${basePath}?${query}` : basePath;
  };
  return (
    <nav className="v1-chips" aria-label="Filter by sport">
      <ChipLink href={href()} active={!active}>
        All
      </ChipLink>
      {SPORT_KEYS.map((k) => (
        <ChipLink key={k} href={href(k)} active={active === k}>
          <Icon name={sportIcon(k)} size={16} />
          {sportLabel(k)}
        </ChipLink>
      ))}
    </nav>
  );
}
