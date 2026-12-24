import type { Metadata } from "next";
import { CreateGameForm } from "@/components/booking/create-game-form";
import { PageTopbar } from "@/components/booking/page-topbar";
import { requirePlayer } from "@/lib/auth/guards";
import { copyGame } from "@/lib/booking/again";
import { isBookingError } from "@/lib/booking/errors";
import { getGameDetail, getStartingCity } from "@/lib/booking/reads";
import { idSchema } from "@/lib/booking/schemas";
import { formatDayShort } from "@/lib/booking/time";
import type { GameDetail } from "@/lib/booking/types";
import { isVenueError } from "@/lib/venues/errors";
import { getVenue, hasLiveVenues, listCities } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create game" };

export default async function NewGamePage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string | string[]; again?: string | string[] }>;
}) {
  const user = await requirePlayer();
  const params = await searchParams;
  const now = new Date();
  const again = await gameToCopy(user.id, params.again);
  // "Create game here" on a venue page; anything that is not an id is ignored
  const id = again ? again.venue?.id : idSchema.safeParse(params.venue).data;
  const [listed, cities, city, venue] = await Promise.all([
    // without an answer the location is plain text, as on a day with no venues
    hasLiveVenues().catch(() => false),
    // the city is optional, so a failed read of it must not close the form
    listCities().catch(() => []),
    getStartingCity(user.id).catch(() => null),
    id
      ? getVenue(id).catch((e: unknown) => {
          if (isVenueError(e) && e.code === "NOT_FOUND") return null; // removed since
          throw e;
        })
      : undefined,
  ]);

  return (
    <div className="v1-scroll">
      {again ? (
        <>
          <PageTopbar title="Create game" backHref={`/app/games/${again.id}`} returns />
          <p className="v1-topbar-sub">
            Copied from {formatDayShort(again.startsAt, now.toISOString())}. Check the details.
          </p>
        </>
      ) : (
        <PageTopbar title="Create game" backHref={venue ? `/app/venues/${venue.id}` : "/app"} />
      )}
      <CreateGameForm
        venues={listed || !!venue}
        initialVenue={venue ?? undefined}
        venueGone={venue === null}
        cities={cities}
        // a copied place keeps its own city, also when it had none
        initialCity={again?.locationText && !again.venue ? again.city : city}
        fields={again ? copyGame(again, now) : undefined}
      />
    </div>
  );
}

// "Play again": a game this player organized. Any other is ignored, like a bad address.
async function gameToCopy(userId: string, param: unknown): Promise<GameDetail | null> {
  const id = idSchema.safeParse(param).data;
  if (!id) return null;
  try {
    const game = await getGameDetail(userId, id);
    return game.viewer.role === "organizer" ? game : null;
  } catch (e) {
    if (isBookingError(e) && e.code === "NOT_FOUND") return null;
    throw e;
  }
}
