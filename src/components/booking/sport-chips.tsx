import { ChipLink } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { sportIcon, sportLabel } from "@/lib/ui/mappings";

// The Games filter rail (Chips in design-handoff/core-loop/screens-games.jsx), shown
// in every state of the list. No active sport = All.
export function SportChips({ active }: { active?: SportKey }) {
  return (
    <nav className="v1-chips" aria-label="Filter by sport">
      <ChipLink href="/app/games" active={!active}>
        All
      </ChipLink>
      {SPORT_KEYS.map((k) => (
        <ChipLink key={k} href={`/app/games?sport=${k}`} active={active === k}>
          <Icon name={sportIcon(k)} size={16} />
          {sportLabel(k)}
        </ChipLink>
      ))}
    </nav>
  );
}
