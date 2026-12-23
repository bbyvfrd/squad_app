import Link from "next/link";
import { EmptyBlock } from "@/components/booking/empty-block";
import { GameCard } from "@/components/booking/game-card";
import { GameRow } from "@/components/booking/game-row";
import { HomeHeader } from "@/components/booking/home-header";
import { ReturnHere } from "@/components/booking/list-return";
import { SearchLink } from "@/components/search/search-parts";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { SportChip } from "@/components/ui/sport-chip";
import { requireUser } from "@/lib/auth/session";
import { getDisplayName, listMyGames, listOpenGames } from "@/lib/booking/reads";
import { formatDayLong } from "@/lib/booking/time";
import { SPORT_KEYS, type GameSummary } from "@/lib/booking/types";
import { sportLabel } from "@/lib/ui/mappings";

export const dynamic = "force-dynamic";

// Port of HomeActive / HomeEmpty (design/screens/core-loop/screens-home.jsx).
export default async function Home() {
  const user = await requireUser();
  const now = new Date().toISOString();
  const [name, hosting, playing, open] = await Promise.all([
    getDisplayName(user.id),
    listMyGames(user.id, { role: "hosting", when: "upcoming", limit: 2 }),
    listMyGames(user.id, { role: "playing", when: "upcoming", activeOnly: true, limit: 2 }),
    listOpenGames(user.id, { limit: 2 }),
  ]);
  // Games the player left or was declined from take no row, but keep the section, so
  // that "See all" still reaches them.
  const inactiveOnly =
    playing.length === 0 &&
    (await listMyGames(user.id, { role: "playing", when: "upcoming", limit: 1 })).length > 0;
  const newUser = hosting.length === 0 && playing.length === 0 && !inactiveOnly;

  return (
    <div className="v1-scroll">
      <HomeHeader name={name} today={formatDayLong(now, now)} />

      <SearchLink />

      <nav className="hm-srail" aria-label="Browse by sport">
        {SPORT_KEYS.map((k) => (
          <Link
            key={k}
            href={`/app/games?sport=${k}`}
            className="hm-sport"
            aria-label={sportLabel(k)}
          >
            <SportChip sport={k} className="hm-sport-ic" />
            <span className="hm-sport-name">{sportLabel(k)}</span>
          </Link>
        ))}
      </nav>

      {newUser ? (
        <>
          <SectionHead title="Your games" />
          <EmptyBlock
            icon="sports"
            title="No games yet"
            sub="Create a game, or find an open one and request a spot."
          >
            <CreateGameLink />
            <ButtonLink href="/app/games" variant="outline">
              Browse games
            </ButtonLink>
          </EmptyBlock>
        </>
      ) : (
        <>
          <div className="mt-s3 grid">
            <CreateGameLink />
          </div>
          <Rows title="Hosting" href="/app/my-games?role=hosting" games={hosting} now={now} />
          {inactiveOnly ? (
            <>
              <SectionHead title="Playing" href="/app/my-games?role=playing" />
              <p className="v1-row-sub">No pending or confirmed spots.</p>
            </>
          ) : (
            <Rows title="Playing" href="/app/my-games?role=playing" games={playing} now={now} />
          )}
        </>
      )}

      {open.items.length > 0 && (
        <>
          <SectionHead title="Open games soon" href="/app/games" />
          <div className="v1-list">
            {open.items.map((g) => (
              <GameCard key={g.id} game={g} now={now} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function CreateGameLink() {
  return (
    <ButtonLink href="/app/games/new">
      <Icon name="add" size={20} />
      Create game
    </ButtonLink>
  );
}

function SectionHead({ title, href }: { title: string; href?: string }) {
  return (
    <div className="hm-sec">
      <h2 className="hm-sec-title">{title}</h2>
      {href && (
        // My games leads back to where it was opened from
        <ReturnHere className="flex">
          <Link href={href} className="v1-sec-link" aria-label={`See all: ${title}`}>
            See all
            <Icon name="chevron_right" size={16} />
          </Link>
        </ReturnHere>
      )}
    </div>
  );
}

function Rows({
  title,
  href,
  games,
  now,
}: {
  title: string;
  href: string;
  games: GameSummary[];
  now: string;
}) {
  if (games.length === 0) return null;
  return (
    <>
      <SectionHead title={title} href={href} />
      <div className="v1-rows">
        {games.map((g) => (
          <GameRow key={g.id} game={g} now={now} />
        ))}
      </div>
    </>
  );
}
