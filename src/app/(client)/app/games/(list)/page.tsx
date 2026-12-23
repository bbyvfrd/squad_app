import Link from "next/link";
import { EmptyBlock } from "@/components/booking/empty-block";
import { GameCard } from "@/components/booking/game-card";
import { ButtonLink } from "@/components/ui/button";
import { ChipLink } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { requireUser } from "@/lib/auth/session";
import { isBookingError } from "@/lib/booking/errors";
import { listOpenGames } from "@/lib/booking/reads";
import { sportParamSchema } from "@/lib/booking/schemas";
import { SPORT_KEYS } from "@/lib/booking/types";
import { sportIcon, sportLabel } from "@/lib/ui/mappings";

export const dynamic = "force-dynamic";

// Port of GamesScreen (design-handoff/core-loop/screens-games.jsx). This lives in the
// (list) group so loading.tsx and error.tsx cover the list only, not /app/games/[id].
export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ sport?: string | string[]; cursor?: string | string[] }>;
}) {
  const params = await searchParams;
  const sport = sportParamSchema.safeParse(params.sport).data; // unknown = All
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;
  const user = await requireUser();
  const { items, nextCursor } = await listOpenGames(user.id, { sport, cursor }).catch(
    (e: unknown) => {
      // a stale or hand-edited cursor shows the first page
      if (isBookingError(e) && e.code === "INVALID_INPUT") {
        return listOpenGames(user.id, { sport });
      }
      throw e;
    },
  );

  const sportName = sport ? `${sportLabel(sport).toLowerCase()} ` : "";
  const empty = items.length === 0;

  return (
    <div className={empty ? "v1-scroll" : "v1-scroll has-fab"}>
      <div className="v1-head">
        <h1>Games</h1>
      </div>
      <nav className="v1-chips" aria-label="Filter by sport">
        <ChipLink href="/app/games" active={!sport}>
          All
        </ChipLink>
        {SPORT_KEYS.map((k) => (
          <ChipLink key={k} href={`/app/games?sport=${k}`} active={sport === k}>
            <Icon name={sportIcon(k)} size={16} />
            {sportLabel(k)}
          </ChipLink>
        ))}
      </nav>

      {empty ? (
        <EmptyBlock
          icon={sport ? sportIcon(sport) : "sports"}
          title={`No open ${sportName}games yet`}
          sub="Be the first to get one going."
        >
          <ButtonLink href="/app/games/new">
            <Icon name="add" size={20} />
            Create game
          </ButtonLink>
        </EmptyBlock>
      ) : (
        <>
          <div className="v1-listhead">
            <h2 className="v1-listhead-title">
              {items.length} open {items.length === 1 ? "game" : "games"}
            </h2>
            <span className="v1-listhead-count">Soonest first</span>
          </div>
          <div className="v1-list">
            {items.map((g) => (
              <GameCard key={g.id} game={g} />
            ))}
          </div>
          {nextCursor && (
            <div className="mt-s3 grid">
              <ButtonLink
                variant="outline"
                href={`/app/games?${new URLSearchParams({
                  ...(sport && { sport }),
                  cursor: nextCursor,
                })}`}
              >
                Show more
              </ButtonLink>
            </div>
          )}
          <Link href="/app/games/new" className="gm-fab">
            <Icon name="add" size={24} />
            Create game
          </Link>
        </>
      )}
    </div>
  );
}
