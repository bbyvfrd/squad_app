import type { Metadata } from "next";
import { EmptyBlock } from "@/components/booking/empty-block";
import { GameCard } from "@/components/booking/game-card";
import {
  MyGamesTabs,
  parseMyGamesQuery,
  type MyGamesQuery,
} from "@/components/booking/my-games-tabs";
import { PageTopbar } from "@/components/booking/page-topbar";
import { PlayAgainCard } from "@/components/booking/play-again";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { requirePlayer } from "@/lib/auth/guards";
import { listMyGames } from "@/lib/booking/reads";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My games" };

// listMyGames has no cursor: read one more than is shown, to say when the list is cut.
const SHOWN = 50;

// Port of MyGames (design/screens/core-loop/screens-mygames.jsx).
export default async function MyGamesPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string | string[]; when?: string | string[] }>;
}) {
  const user = await requirePlayer();
  const params = await searchParams;
  const query = parseMyGamesQuery(params.role, params.when);
  const now = new Date().toISOString();
  const games = await listMyGames(user.id, { ...query, limit: SHOWN + 1 });
  const past = query.when === "past";

  return (
    <div className="v1-scroll">
      <PageTopbar title="My games" backHref="/app" returns />
      <MyGamesTabs {...query} />
      {games.length === 0 ? (
        <Empty {...query} />
      ) : (
        <div className="v1-list">
          {games
            .slice(0, SHOWN)
            .map((g) =>
              past && query.role === "hosting" ? (
                <PlayAgainCard key={g.id} game={g} now={now} />
              ) : (
                <GameCard key={g.id} game={g} past={past} requests now={now} />
              ),
            )}
        </div>
      )}
      {games.length > SHOWN && (
        <p className="v1-more">
          Showing the {past ? "latest" : "first"} {SHOWN} games.
        </p>
      )}
    </div>
  );
}

function Empty({ role, when }: MyGamesQuery) {
  if (when === "past") {
    return (
      <EmptyBlock
        icon={role === "hosting" ? "sports" : "inbox"}
        title="No past games"
        sub={`Games you ${role === "hosting" ? "hosted" : "requested"} move here once they start.`}
      />
    );
  }
  return role === "hosting" ? (
    <EmptyBlock
      icon="sports"
      title="You're not hosting any games"
      sub="Set a time, a place and a capacity. Players request spots, you approve them."
    >
      <ButtonLink href="/app/games/new">
        <Icon name="add" size={20} />
        Create game
      </ButtonLink>
    </EmptyBlock>
  ) : (
    <EmptyBlock icon="inbox" title="No requests yet" sub="Find an open game and request a spot.">
      <ButtonLink href="/app/games">
        <Icon name="search" size={20} />
        Browse games
      </ButtonLink>
    </EmptyBlock>
  );
}
