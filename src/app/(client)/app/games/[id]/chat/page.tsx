import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ChatView } from "@/components/chat/chat-view";
import { requirePlayer } from "@/lib/auth/guards";
import { isBookingError } from "@/lib/booking/errors";
import { getGameDetail } from "@/lib/booking/reads";
import { idSchema } from "@/lib/booking/schemas";
import { isChatError } from "@/lib/chat/errors";
import { countUnread, readChat } from "@/lib/chat/reads";

export const metadata: Metadata = { title: "Game chat" };
export const dynamic = "force-dynamic";

// For the organizer and confirmed players. Anyone else goes to the game, which says where
// they stand: not asked yet, still waiting, or removed.
export default async function GameChatPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePlayer();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [game, chat, unread] = await Promise.all([
    getGameDetail(user.id, id),
    readChat(user.id, id),
    countUnread(user.id, id),
  ]).catch((e: unknown) => {
    if (isChatError(e) && e.code === "NOT_IN_GAME") redirect(`/app/games/${id}`);
    if ((isBookingError(e) || isChatError(e)) && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  return (
    <ChatView
      game={game}
      me={user.id}
      initial={chat}
      unread={unread}
      now={new Date().toISOString()}
    />
  );
}
