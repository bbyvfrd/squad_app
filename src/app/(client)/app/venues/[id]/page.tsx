import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameCard } from "@/components/booking/game-card";
import { ReturnHere } from "@/components/booking/list-return";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { newGameAt } from "@/components/venues/venue-card";
import { VenueView } from "@/components/venues/venue-view";
import { requirePlayer } from "@/lib/auth/guards";
import { listOpenGames } from "@/lib/booking/reads";
import { idSchema } from "@/lib/booking/schemas";
import { PAGE_SIZE, type Page, type GameSummary } from "@/lib/booking/types";
import { isVenueError } from "@/lib/venues/errors";
import { getVenue } from "@/lib/venues/reads";

export const metadata: Metadata = { title: "Venue" };
export const dynamic = "force-dynamic";

export default async function VenuePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePlayer();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const venue = await getVenue(id).catch((e: unknown) => {
    if (isVenueError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const games = await listOpenGames(user.id, { venue: id });
  return (
    <VenueView
      venue={venue}
      backHref="/app/venues"
      games={<OpenGames {...games} />}
      actions={
        <ButtonLink href={newGameAt(id)}>
          <Icon name="add" size={20} />
          Create game here
        </ButtonLink>
      }
    />
  );
}

// The first page only: a venue with more open games than that is rare.
function OpenGames({ items, nextCursor }: Page<GameSummary>) {
  if (items.length === 0) {
    return <p className="vv-quiet">No open games here yet. Be the first to get one going.</p>;
  }
  const now = new Date().toISOString();
  return (
    <>
      <ReturnHere inItem className="vv-games">
        {items.map((g) => (
          <GameCard key={g.id} game={g} now={now} />
        ))}
      </ReturnHere>
      {nextCursor && <p className="v1-more">Showing the first {PAGE_SIZE} games.</p>}
    </>
  );
}
