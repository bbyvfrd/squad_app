import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailView } from "@/components/booking/detail-view";
import { requirePlayer } from "@/lib/auth/guards";
import { isBookingError } from "@/lib/booking/errors";
import { listRequestsForOrganizer } from "@/lib/booking/participations";
import { getGameDetail } from "@/lib/booking/reads";
import { idSchema } from "@/lib/booking/schemas";
import { countUnread } from "@/lib/chat/reads";
import { inChat } from "@/lib/chat/rules";

export const metadata: Metadata = { title: "Game" };
export const dynamic = "force-dynamic";

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePlayer();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const game = await getGameDetail(user.id, id).catch((e: unknown) => {
    if (isBookingError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  // The organizer's row says who asked; GameDetail only carries the count.
  const open = game.status !== "cancelled" && !game.started;
  const pendingNames =
    open && game.pendingCount
      ? (await listRequestsForOrganizer(user.id, id))
          .filter((r) => r.status === "requested")
          .map((r) => r.player.name)
      : undefined;
  const unread = inChat(game) ? await countUnread(user.id, id) : 0;
  return (
    <DetailView
      game={game}
      pendingNames={pendingNames}
      unread={unread}
      now={new Date().toISOString()}
      viewerId={user.id}
    />
  );
}
