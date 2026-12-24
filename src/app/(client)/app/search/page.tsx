import type { Metadata } from "next";
import { Fragment } from "react";
import { EmptyBlock } from "@/components/booking/empty-block";
import { GameCard } from "@/components/booking/game-card";
import { ReturnHere } from "@/components/booking/list-return";
import { ResultGroup } from "@/components/search/result-group";
import { PeopleNote, SearchStart, SportResult } from "@/components/search/search-parts";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { VenueCard } from "@/components/venues/venue-card";
import { requirePlayer } from "@/lib/auth/guards";
import { listOpenGames } from "@/lib/booking/reads";
import { GROUP_MAX, GROUP_STEP, readSearch, searchHref } from "@/lib/search/address";
import { sportsNamed } from "@/lib/search/sports";
import { toSearchParams, type PageParams } from "@/lib/ui/list-url";
import { listVenues } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Search" };

// Not drawn (discovery spec, F11): games, venues and sports, never people. The box is in
// layout.tsx. Show more reads a group again, five longer, instead of following its cursor:
// the address then holds all that is on screen, so Back brings it back.
export default async function SearchPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  const user = await requirePlayer();
  const search = readSearch(toSearchParams(await searchParams));
  const { q } = search;
  if (!q) {
    return (
      <>
        <Status />
        <SearchStart />
      </>
    );
  }

  const [games, venues] = await Promise.all([
    listOpenGames(user.id, { q, limit: search.games }),
    listVenues({ q, limit: search.venues }),
  ]);
  const sports = sportsNamed(q);
  const now = new Date().toISOString();
  const more = (group: "games" | "venues", nextCursor: string | null) =>
    nextCursor && search[group] < GROUP_MAX
      ? searchHref({ ...search, [group]: search[group] + GROUP_STEP })
      : undefined;
  const none = games.items.length === 0 && venues.items.length === 0;

  const result = [
    counted(sports.length, "sport"),
    counted(games.items.length, "game", !!games.nextCursor),
    counted(venues.items.length, "venue", !!venues.nextCursor),
  ].filter(Boolean);
  const status = result.join(" and ") || "Nothing found";

  return (
    <>
      <Status>{status.charAt(0).toUpperCase() + status.slice(1)}</Status>
      {sports.length > 0 && (
        <section className="se-group" aria-labelledby="found-sports">
          <div className="v1-listhead">
            <h2 id="found-sports" className="v1-listhead-title">
              Sports
            </h2>
          </div>
          <div className="v1-rows">
            {sports.map((sport) => (
              <SportResult key={sport} sport={sport} />
            ))}
          </div>
        </section>
      )}
      {none && sports.length > 0 && (
        <p className="se-quiet">No games or venues are called &quot;{q}&quot;.</p>
      )}
      {none && sports.length === 0 && (
        <>
          <EmptyBlock
            icon="search_off"
            title="Nothing found"
            sub="Try a shorter word, or create the game yourself."
          >
            <ButtonLink href="/app/games/new">
              <Icon name="add" size={20} />
              Create game
            </ButtonLink>
          </EmptyBlock>
          <PeopleNote />
        </>
      )}
      <ReturnHere>
        {/* keyed by the text: a new search starts its groups over */}
        <Fragment key={q}>
          <ResultGroup
            title="Games"
            order="Soonest first"
            shown={games.items.length}
            more={!!games.nextCursor}
            moreHref={more("games", games.nextCursor)}
          >
            {games.items.map((g) => (
              <GameCard key={g.id} game={g} now={now} />
            ))}
          </ResultGroup>
          <ResultGroup
            title="Venues"
            order="A to Z"
            shown={venues.items.length}
            more={!!venues.nextCursor}
            moreHref={more("venues", venues.nextCursor)}
          >
            {venues.items.map((v) => (
              <VenueCard key={v.id} venue={v} href={`/app/venues/${v.id}`} />
            ))}
          </ResultGroup>
        </Fragment>
      </ReturnHere>
    </>
  );
}

// Every state has it in the same place, so its new text is read out.
const Status = ({ children }: { children?: React.ReactNode }) => (
  <p role="status" className="sr-only">
    {children}
  </p>
);

const counted = (n: number, what: string, more = false) =>
  n > 0 && `${more ? "first " : ""}${n} ${what}${n === 1 ? "" : "s"}`;
