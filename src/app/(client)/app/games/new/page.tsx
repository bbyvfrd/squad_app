import type { Metadata } from "next";
import { CreateGameForm } from "@/components/booking/create-game-form";
import { PageTopbar } from "@/components/booking/page-topbar";
import { requirePlayer } from "@/lib/auth/guards";
import { getStartingCity } from "@/lib/booking/reads";
import { idSchema } from "@/lib/booking/schemas";
import { isVenueError } from "@/lib/venues/errors";
import { getVenue, hasLiveVenues, listCities } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create game" };

export default async function NewGamePage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string | string[] }>;
}) {
  const user = await requirePlayer();
  // "Create game here" on a venue page; anything that is not an id is ignored
  const id = idSchema.safeParse((await searchParams).venue).data;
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
      <PageTopbar title="Create game" backHref={venue ? `/app/venues/${venue.id}` : "/app"} />
      <CreateGameForm
        venues={listed || !!venue}
        initialVenue={venue ?? undefined}
        venueGone={venue === null}
        cities={cities}
        initialCity={city}
      />
    </div>
  );
}
