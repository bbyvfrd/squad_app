import { Link } from "@/components/ui/link";
import { EmptyBlock } from "@/components/booking/empty-block";
import { GameCard } from "@/components/booking/game-card";
import { SportChips } from "@/components/booking/sport-chips";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { requirePlayer } from "@/lib/auth/guards";
import { isBookingError } from "@/lib/booking/errors";
import { listOpenGames } from "@/lib/booking/reads";
import { sportParamSchema } from "@/lib/booking/schemas";
import { sportIcon, sportInSentence } from "@/lib/ui/mappings";

export const dynamic = "force-dynamic";

// Port of GamesScreen (design/screens/core-loop/screens-games.jsx). This lives in the
// (list) group so loading.tsx and error.tsx cover the list only, not /app/games/[id].
export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ sport?: string | string[]; cursor?: string | string[] }>;
}) {
  const user = await requirePlayer();
  const params = await searchParams;
  const sport = sportParamSchema.safeParse(params.sport).data; // unknown = All
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;
  const now = new Date().toISOString();
  // A cursor counts only if it is accepted and still has games behind it. A stale,
  // hand-edited or exhausted one shows the first page.
  const later = cursor
    ? await listOpenGames(user.id, { sport, cursor }).catch((e: unknown) => {
        if (isBookingError(e) && e.code === "INVALID_INPUT") return null;
        throw e;
      })
    : null;
  const paged = !!later?.items.length;
  const { items, nextCursor } = paged ? later! : await listOpenGames(user.id, { sport });
  // listOpenGames returns one page, so its length is a total only if it is the only one
  const complete = !paged && !nextCursor;
  const sportName = sport ? `${sportInSentence(sport)} ` : "";
  const empty = items.length === 0;

  return (
    <div className={empty ? "v1-scroll" : "v1-scroll has-fab"}>
      <div className="v1-head">
        <h1>Games</h1>
      </div>
      <SportChips active={sport} />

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
              {complete
                ? `${items.length} open ${items.length === 1 ? "game" : "games"}`
                : "Open games"}
            </h2>
            <span className="v1-listhead-count">Soonest first</span>
          </div>
          <div className="v1-list">
            {items.map((g) => (
              <GameCard key={g.id} game={g} now={now} />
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
