"use client";

import { GameCard } from "@/components/booking/game-card";
import { formatWhen } from "@/lib/booking/time";
import type { GameSummary } from "@/lib/booking/types";
import type { Point } from "@/lib/map/point";
import { sportLabel } from "@/lib/ui/mappings";
import { PlacesMap } from "./places-map";

// The Games tab as a map.
export function GamesMap({
  games,
  now,
  ...rest
}: {
  games: GameSummary[];
  now: string; // the server's render time, ISO 8601
  href: string;
  listHref: string;
  home: Point | null;
}) {
  return (
    <PlacesMap
      {...rest}
      screen="games"
      label="Map of open games"
      items={games}
      look={(g) => g.sport}
      describe={([first, ...more]) =>
        more.length
          ? `${more.length + 1} games`
          : `${first.title}, ${sportLabel(first.sport)}, ${formatWhen(first.startsAt, first.endsAt, now)}`
      }
      placeName={(g) => g.venue?.name ?? g.locationText ?? g.title}
      card={(g) => <GameCard key={g.id} game={g} now={now} />}
    />
  );
}
