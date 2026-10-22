import { notFound } from "next/navigation";
import { DetailView } from "@/components/booking/detail-view";
import { requireUser } from "@/lib/auth/session";
import { isBookingError } from "@/lib/booking/errors";
import { getGameDetail } from "@/lib/booking/reads";
import { idSchema } from "@/lib/booking/schemas";

export const dynamic = "force-dynamic";

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const user = await requireUser();
  const game = await getGameDetail(user.id, id).catch((e: unknown) => {
    if (isBookingError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  return <DetailView game={game} />;
}
