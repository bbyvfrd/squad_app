import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { EmptyBlock } from "@/components/booking/empty-block";
import { GameCard } from "@/components/booking/game-card";
import { GameRow } from "@/components/booking/game-row";
import { HomeHeader } from "@/components/booking/home-header";
import { ReturnHere } from "@/components/booking/list-return";
import { NextGameCard } from "@/components/booking/next-game-card";
import { SportRail } from "@/components/booking/sport-rail";
import { SearchLink } from "@/components/search/search-parts";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { VenueTile } from "@/components/venues/venue-tile";
import { requirePlayer } from "@/lib/auth/guards";
import { gamesHref } from "@/lib/booking/filters";
import {
  getDisplayName,
  getNextGame,
  getStartingCity,
  listMyGames,
  listOpenGames,
} from "@/lib/booking/reads";
import { formatDayLong } from "@/lib/booking/time";
import type { GameSummary } from "@/lib/booking/types";
import { countForBell } from "@/lib/notifications/reminders";
import { getMySports } from "@/lib/profile/reads";
import { venuesHref } from "@/lib/venues/filters";
import { listVenues } from "@/lib/venues/reads";

export const metadata: Metadata = { title: "Home" };
export const dynamic = "force-dynamic";

const ROWS = 2; // in each of Hosting and Playing
const VENUES = 6;

// Port of HomeActive / HomeEmpty (design/screens/core-loop/screens-home.jsx). The next game,
// the venues and the entrance come from the older Home board.
export default async function Home() {
  const user = await requirePlayer();
  const now = new Date().toISOString();
  // One row more than fits: the next game takes its place in the card above.
  const [name, next, hosting, playing, open, venues, unread] = await Promise.all([
    getDisplayName(user.id),
    getNextGame(user.id),
    listMyGames(user.id, { role: "hosting", when: "upcoming", limit: ROWS + 1 }),
    listMyGames(user.id, {
      role: "playing",
      when: "upcoming",
      activeOnly: true,
      limit: ROWS + 1,
    }),
    soonGames(user.id),
    someVenues(user.id),
    countForBell(user.id),
  ]);
  // Games the player left or was declined from take no row, but keep the section, so
  // that "See all" still reaches them.
  const inactiveOnly =
    playing.length === 0 &&
    (await listMyGames(user.id, { role: "playing", when: "upcoming", limit: 1 })).length > 0;
  const newUser = hosting.length === 0 && playing.length === 0 && !inactiveOnly;

  const rest = (games: GameSummary[]) => games.filter((g) => g.id !== next?.id).slice(0, ROWS);
  const hostingRows = rest(hosting);
  const playingRows = rest(playing);
  // With nothing left to list, the section goes, and its "See all" moves up to the card.
  const role = next?.viewer.role === "organizer" ? "hosting" : "playing";
  const alone = (role === "hosting" ? hostingRows : playingRows).length === 0 && !inactiveOnly;

  return (
    <div className="v1-scroll">
      <HomeHeader name={name} today={formatDayLong(now, now)} unread={unread} />

      <SearchLink />

      <SportRail />

      {newUser ? (
        <Rise>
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
        </Rise>
      ) : (
        <>
          {next && (
            <Rise>
              <SectionHead
                title="Your next game"
                href={alone ? MY_GAMES[role].href : undefined}
                all={MY_GAMES[role].title}
              />
              <ReturnHere>
                <NextGameCard game={next} now={now} />
              </ReturnHere>
            </Rise>
          )}
          <Rise order={1}>
            <div className="mt-s3 grid">
              <CreateGameLink />
            </div>
            <Rows {...MY_GAMES.hosting} games={hostingRows} now={now} />
            {inactiveOnly ? (
              <>
                <SectionHead {...MY_GAMES.playing} />
                <p className="v1-row-sub">No pending or confirmed spots.</p>
              </>
            ) : (
              <Rows {...MY_GAMES.playing} games={playingRows} now={now} />
            )}
          </Rise>
        </>
      )}

      {open.items.length > 0 && (
        <Rise order={2}>
          <SectionHead title={open.title} href={open.href} all={open.all} />
          <ReturnHere className="v1-list">
            {open.items.map((g) => (
              <GameCard key={g.id} game={g} now={now} />
            ))}
          </ReturnHere>
        </Rise>
      )}

      {venues.items.length > 0 && (
        <Rise order={3}>
          <SectionHead
            title={venues.city ? `Venues in ${venues.city.name}` : "Venues"}
            href={venuesHref({ city: venues.city })}
          />
          <ReturnHere className="hm-venues">
            {venues.items.map((v) => (
              <VenueTile key={v.id} venue={v} city={!venues.city} />
            ))}
          </ReturnHere>
        </Rise>
      )}
    </div>
  );
}

const MY_GAMES = {
  hosting: { title: "Hosting", href: "/app/my-games?role=hosting" },
  playing: { title: "Playing", href: "/app/my-games?role=playing" },
};

// Open games in the sports the player saved, or in any sport when none are saved or none of
// those has a game. The Games screen filters by one sport, so "See all" does too, or by none.
async function soonGames(userId: string) {
  const sports = await getMySports(userId);
  if (sports.length > 0) {
    const { items } = await listOpenGames(userId, { sports, limit: 2 });
    const sport = sports.length === 1 ? sports[0] : undefined;
    const all = sport ? undefined : "Open games";
    if (items.length > 0)
      return { items, title: "Games in your sports", href: gamesHref({ sport }), all };
  }
  const { items } = await listOpenGames(userId, { limit: 2 });
  return { items, title: "Open games soon", href: gamesHref({}), all: undefined };
}

// Venues in the player's city, or in any city when theirs is unknown or has none.
async function someVenues(userId: string) {
  const city = await getStartingCity(userId);
  if (city) {
    const { items } = await listVenues({ city: city.key, limit: VENUES });
    if (items.length > 0) return { items, city };
  }
  return { items: (await listVenues({ limit: VENUES })).items, city: undefined };
}

// The entrance: a part fades in and settles, one after the other. Only the parts under the
// sport row, because the placeholder already showed the ones above.
function Rise({ order = 0, children }: { order?: number; children: React.ReactNode }) {
  return (
    <div className="hm-rise" style={{ "--hm-order": order } as React.CSSProperties}>
      {children}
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

function SectionHead({
  title,
  href,
  all = title,
}: {
  title: string;
  href?: string;
  all?: string; // what "See all" leads to, when that is not the title
}) {
  return (
    <div className="hm-sec">
      <h2 className="hm-sec-title">{title}</h2>
      {href && (
        // My games leads back to where it was opened from
        <ReturnHere className="flex">
          <Link href={href} className="v1-sec-link" aria-label={`See all: ${all}`}>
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
