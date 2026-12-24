import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ManageRequests } from "@/components/booking/manage-requests";
import { requirePlayer } from "@/lib/auth/guards";
import { isBookingError } from "@/lib/booking/errors";
import { listRequestsForOrganizer } from "@/lib/booking/participations";
import { getGameDetail } from "@/lib/booking/reads";
import { idSchema } from "@/lib/booking/schemas";

export const metadata: Metadata = { title: "Manage requests" };
export const dynamic = "force-dynamic";

// Organizer only: a missing game and someone else's game both render not found, so
// a non organizer never learns the page exists.
export default async function ManageRequestsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePlayer();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [game, requests] = await Promise.all([
    getGameDetail(user.id, id),
    listRequestsForOrganizer(user.id, id),
  ]).catch((e: unknown) => {
    if (isBookingError(e) && (e.code === "NOT_FOUND" || e.code === "FORBIDDEN")) notFound();
    throw e;
  });
  // "Asked 5 min ago" is worded against this instant on both server and browser.
  return <ManageRequests game={game} requests={requests} now={new Date().toISOString()} />;
}
