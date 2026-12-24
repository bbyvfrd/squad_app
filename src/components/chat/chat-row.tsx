import { Icon } from "@/components/ui/icon";
import { Link } from "@/components/ui/link";
import type { GameDetail } from "@/lib/booking/types";
import { inChat } from "@/lib/chat/rules";

// The way into the chat, on game detail. Only for those who are in it.
export function ChatRow({ game, unread = 0 }: { game: GameDetail; unread?: number }) {
  if (!inChat(game)) return null;
  let sub = "For the organizer and confirmed players";
  if (unread > 0) sub = unread === 1 ? "1 new message" : `${unread} new messages`;
  return (
    <Link href={`/app/games/${game.id}/chat`} className="v1-row v1-reqrow">
      <span className="v1-info-ic">
        <Icon name="chat" size={24} />
      </span>
      <span className="v1-row-body">
        <span className="v1-row-title">
          Game chat
          {unread > 0 && (
            <span className="ch-count" aria-hidden>
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </span>
        <span className="v1-row-sub block">{sub}</span>
      </span>
      <span className="v1-row-go">
        <Icon name="chevron_right" size={24} />
      </span>
    </Link>
  );
}
