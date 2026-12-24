import { Icon } from "@/components/ui/icon";
import { Link } from "@/components/ui/link";
import { formatAgo } from "@/lib/booking/time";
import type { NotificationItem, NotificationKind } from "@/lib/notifications/types";
import { cn } from "@/lib/ui/cn";
import type { IconName } from "@/lib/ui/icon-names";

// The colors are the statuses' own (docs/design/design-system.md): green for a confirmed spot,
// ochre for what waits for an answer, red for cancelled. The rest is no status and stays plain.
const LOOK: Record<NotificationKind, { icon: IconName; tone?: string }> = {
  spot_requested: { icon: "person", tone: "is-warning" },
  spot_approved: { icon: "check", tone: "is-success" },
  spot_declined: { icon: "close" },
  spot_removed: { icon: "remove" },
  player_left: { icon: "logout" },
  spot_opened: { icon: "group", tone: "is-warning" },
  game_changed: { icon: "edit" },
  game_cancelled: { icon: "event_busy", tone: "is-error" },
  reminder_day: { icon: "event" },
  reminder_soon: { icon: "schedule" },
  chat_message: { icon: "mail" },
};

export function NotificationRow({
  item,
  fresh,
  now,
}: {
  item: NotificationItem;
  fresh: boolean; // not seen before this visit
  now: string;
}) {
  const { icon, tone } = LOOK[item.kind];
  const ago = formatAgo(item.createdAt, now);
  return (
    <Link href={item.href} className={cn("v1-row nt-row", !fresh && "is-seen")}>
      <span className={cn("nt-ic", tone)}>
        <Icon name={icon} size={20} />
      </span>
      <div className="v1-row-body">
        <div className="nt-title">
          {fresh && <span className="sr-only">New: </span>}
          {item.title}
        </div>
        <div className="v1-row-sub">{item.body}</div>
        <div className="nt-ago">{ago[0].toUpperCase() + ago.slice(1)}</div>
      </div>
      {fresh && <span className="nt-dot" aria-hidden />}
    </Link>
  );
}
