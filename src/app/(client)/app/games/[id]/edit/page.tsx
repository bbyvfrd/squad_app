import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CreateGameForm } from "@/components/booking/create-game-form";
import { PageTopbar } from "@/components/booking/page-topbar";
import { requirePlayer } from "@/lib/auth/guards";
import { gameFields } from "@/lib/booking/edit";
import { isBookingError } from "@/lib/booking/errors";
import { getGameDetail } from "@/lib/booking/reads";
import { idSchema } from "@/lib/booking/schemas";
import { getVenue, hasLiveVenues, listCities } from "@/lib/venues/reads";

export const metadata: Metadata = { title: "Edit game" };
export const dynamic = "force-dynamic";

// Organizer only, and not found for anyone else, like Manage requests.
export default async function EditGamePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePlayer();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const game = await getGameDetail(user.id, id).catch((e: unknown) => {
    if (isBookingError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  if (game.viewer.role !== "organizer") notFound();
  // nothing left to change: the game page says why
  if (game.status === "cancelled" || game.started) redirect(`/app/games/${id}`);

  const [listed, cities, venue] = await Promise.all([
    // as in Create game: without these two the form still works
    hasLiveVenues().catch(() => false),
    listCities().catch(() => []),
    game.venue ? getVenue(game.venue.id) : undefined,
  ]);
  return (
    <div className="v1-scroll">
      <PageTopbar title="Edit game" backHref={`/app/games/${id}`} />
      <CreateGameForm
        venues={listed || !!venue}
        initialVenue={venue}
        cities={cities}
        homeCity={game.city?.key}
        fields={gameFields(game)}
        editing={{
          id,
          confirmed: game.confirmedCount,
          waiting: game.pendingCount ?? 0,
          full: game.status === "full",
        }}
      />
    </div>
  );
}
