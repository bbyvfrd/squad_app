import { Link } from "@/components/ui/link";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { SportChip } from "@/components/ui/sport-chip";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatWhen } from "@/lib/booking/time";
import type { GameSummary } from "@/lib/booking/types";
import {
  hasUnseenChange,
  nothingPending,
  placeLine,
  viewerBadge,
  waitingCount,
} from "@/lib/booking/view";
import { CHANGED_BADGE, PARTICIPATION_BADGE } from "@/lib/ui/mappings";

// Port of GameRow (design/screens/core-loop/v1-shared.jsx): Home's Hosting and
// Playing rows. A cancelled game says so, whatever the viewer's own status was.
export function GameRow({ game, now }: { game: GameSummary; now: string }) {
  const place = placeLine(game);
  return (
    <Link href={`/app/games/${game.id}`} className="v1-row">
      <SportChip sport={game.sport} />
      <div className="v1-row-body">
        <div className="v1-row-title">{game.title}</div>
        <div className="v1-row-sub">
          {formatWhen(game.startsAt, game.endsAt, now)}
          {place ? ` · ${place}` : ""}
        </div>
        <div className="v1-row-badges">
          <RowBadges game={game} />
        </div>
      </div>
      <span className="v1-row-go">
        <Icon name="chevron_right" size={24} />
      </span>
    </Link>
  );
}

function RowBadges({ game }: { game: GameSummary }) {
  const badge = viewerBadge(game);
  const hosting = game.viewer.role === "organizer";
  const cancelled = game.status === "cancelled";
  const pending = game.pendingCount ?? 0;
  return (
    <>
      {badge && (hosting || !cancelled) && <StatusBadge kind="viewer" status={badge} />}
      {hasUnseenChange(game) && (
        <Badge variant={CHANGED_BADGE.className}>{CHANGED_BADGE.label}</Badge>
      )}
      {cancelled && <StatusBadge kind="game" status="cancelled" />}
      {hosting && !cancelled && pending > 0 && (
        <Badge variant={PARTICIPATION_BADGE.requested.className}>
          {waitingCount(game)}
          {game.status !== "full" && (pending === 1 ? " request" : " requests")}
        </Badge>
      )}
      {hosting && !cancelled && pending === 0 && (
        <span className="v1-row-sub">{nothingPending(game)}</span>
      )}
    </>
  );
}
