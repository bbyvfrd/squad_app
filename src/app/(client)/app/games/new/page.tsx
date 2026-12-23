import { CreateGameForm } from "@/components/booking/create-game-form";
import { PageTopbar } from "@/components/booking/page-topbar";
import { requireUser } from "@/lib/auth/session";
import { idSchema } from "@/lib/booking/schemas";
import { isVenueError } from "@/lib/venues/errors";
import { getVenue, hasLiveVenues } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";

export default async function NewGamePage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string | string[] }>;
}) {
  // "Create game here" on a venue page; anything that is not an id is ignored
  const id = idSchema.safeParse((await searchParams).venue).data;
  if (id) await requireUser();
  const [listed, venue] = await Promise.all([
    // without an answer the location is plain text, as on a day with no venues
    hasLiveVenues().catch(() => false),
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
      />
    </div>
  );
}
