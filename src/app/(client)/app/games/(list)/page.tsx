import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { EmptyBlock } from "@/components/booking/empty-block";
import { GameCard } from "@/components/booking/game-card";
import { GamesFilters } from "@/components/booking/games-filters";
import { ReturnHere } from "@/components/booking/list-return";
import { GamesMap } from "@/components/map/games-map";
import { ListHead, NotOnTheMap, onTheMap } from "@/components/map/list-head";
import { buttonClass, ButtonLink } from "@/components/ui/button";
import { FilteredList, FilterLink, FilterScope } from "@/components/ui/filter-scope";
import { Icon } from "@/components/ui/icon";
import { requirePlayer } from "@/lib/auth/guards";
import { isBookingError } from "@/lib/booking/errors";
import { gamesHref, readGameFilters, toGameQuery } from "@/lib/booking/filters";
import {
  countOpenGames,
  getStartingCity,
  listOpenGames,
  listOpenGamesOnMap,
} from "@/lib/booking/reads";
import { bakuToday, formatDayHeading } from "@/lib/booking/time";
import type { GameSummary } from "@/lib/booking/types";
import { toSearchParams, type PageParams } from "@/lib/ui/list-url";
import { listCities } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Games" };

// Port of GamesScreen (design/screens/core-loop/screens-games.jsx), with the filters of the
// discovery spec, as a list or as a map (maps spec). This lives in the (list) group so
// loading.tsx and error.tsx cover the list only, not /app/games/[id].
export default async function GamesPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  const user = await requirePlayer();
  const params = await searchParams;
  const at = new Date();
  const now = at.toISOString();
  const cities = await listCities();
  const filters = readGameFilters(toSearchParams(params), cities, now);
  const asked = toGameQuery(filters);
  const onMap = filters.view === "map";
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;

  // A cursor counts only if it is accepted and still has games behind it. A stale,
  // hand-edited or exhausted one shows the first page.
  async function readPage() {
    const later = cursor
      ? await listOpenGames(user.id, { ...asked, cursor }, at).catch((e: unknown) => {
          if (isBookingError(e) && e.code === "INVALID_INPUT") return null;
          throw e;
        })
      : null;
    return later?.items.length ? later : listOpenGames(user.id, asked, at);
  }
  const [{ items, nextCursor }, { total, days }, city] = await Promise.all([
    onMap
      ? listOpenGamesOnMap(user.id, asked, at).then((games) => ({ items: games, nextCursor: null }))
      : readPage(),
    countOpenGames(user.id, asked, at),
    onMap ? getStartingCity(user.id) : null,
  ]);

  // on the map there can be games without a pin
  const empty = items.length === 0 && (!onMap || total === 0);
  const mapShows = onMap && items.length > 0;
  const none = empty && Object.values(asked).every((value) => !value); // no games at all
  const result = empty
    ? none
      ? "No open games yet"
      : "No games match"
    : `${total} open ${total === 1 ? "game" : "games"}`;

  return (
    <div className={none || mapShows ? "v1-scroll" : "v1-scroll has-fab"}>
      <FilterScope>
        <GamesFilters cities={cities} days={days} now={now} />
        {/* a changed filter keeps this element, so its new text is read out */}
        <p role="status" className="sr-only">
          {result}
        </p>
        <FilteredList>
          {none ? (
            <EmptyBlock icon="sports" title={result} sub="Be the first to get one going.">
              <ButtonLink href="/app/games/new">
                <Icon name="add" size={20} />
                Create game
              </ButtonLink>
            </EmptyBlock>
          ) : empty ? (
            <EmptyBlock icon="search_off" title={result} sub="Try another day or fewer filters.">
              <FilterLink
                href={gamesHref({ view: filters.view })}
                className={buttonClass({ variant: "outline" })}
              >
                Clear filters
              </FilterLink>
            </EmptyBlock>
          ) : (
            <>
              <ListHead
                title={result}
                sub={onMap ? onTheMap(items.length, total) : "Soonest first"}
                view={filters.view}
                otherHref={gamesHref({ ...filters, view: onMap ? undefined : "map" })}
              />
              {mapShows ? (
                <GamesMap
                  games={items}
                  now={now}
                  href={gamesHref(filters)}
                  listHref={gamesHref({ ...filters, view: undefined })}
                  home={cities.find((c) => c.key === city?.key)?.center ?? null}
                />
              ) : onMap ? (
                <NotOnTheMap listHref={gamesHref({ ...filters, view: undefined })}>
                  The organizers didn&apos;t mark the exact spot.
                </NotOnTheMap>
              ) : (
                <>
                  <ReturnHere>
                    {byDay(items).map(([day, games]) => (
                      <section key={day} className="gm-group" aria-labelledby={`day-${day}`}>
                        <h3 id={`day-${day}`} className="gm-group-day">
                          {formatDayHeading(day, now)}
                        </h3>
                        <div className="v1-list">
                          {games.map((g) => (
                            <GameCard key={g.id} game={g} now={now} />
                          ))}
                        </div>
                      </section>
                    ))}
                  </ReturnHere>
                  {nextCursor && (
                    <div className="mt-s3 grid">
                      <ButtonLink
                        variant="outline"
                        href={gamesHref({ ...filters, cursor: nextCursor })}
                      >
                        Show more
                      </ButtonLink>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </FilteredList>
      </FilterScope>
      {!none && !mapShows && (
        <Link href="/app/games/new" className="gm-fab">
          <Icon name="add" size={24} />
          Create game
        </Link>
      )}
    </div>
  );
}

// The games come soonest first, so each day's are together.
function byDay(games: GameSummary[]): [string, GameSummary[]][] {
  const days = new Map<string, GameSummary[]>();
  for (const g of games) {
    const day = bakuToday(new Date(g.startsAt));
    days.set(day, [...(days.get(day) ?? []), g]);
  }
  return [...days];
}
