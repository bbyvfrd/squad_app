import { AvatarStack } from "@/components/ui/avatar-stack";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { SkillTag } from "@/components/ui/skill-tag";
import { SportChip } from "@/components/ui/sport-chip";
import { Spots } from "@/components/ui/spots";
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
import { cn } from "@/lib/ui/cn";
import { CHANGED_BADGE, PARTICIPATION_BADGE } from "@/lib/ui/mappings";

// Port of GameCard (design/screens/core-loop/v1-shared.jsx): the Games list, Home's
// open games and My games. The whole card is one link, so nothing inside it may be
// interactive. A past game offers nothing to act on: no "Open", spots left or pending.
// A player's status is not shown beside "Cancelled" (as in GameRow).
export function GameCard({
  game,
  past,
  requests, // My games: a hosted game says when nothing is pending
  now,
}: {
  game: GameSummary;
  past?: boolean;
  requests?: boolean;
  now: string; // the server's render time, ISO 8601
}) {
  const viewer = viewerBadge(game);
  const hidden =
    (game.viewer.role === "player" && game.status === "cancelled") ||
    (past && (viewer === "pending" || viewer === "waitlisted")); // never answered
  const badge = hidden ? null : viewer;
  const actionable = !past && game.status !== "cancelled";
  const pending = actionable ? (game.pendingCount ?? 0) : 0;
  return (
    <Card href={`/app/games/${game.id}`} className={cn("v1-card", past && "is-past")}>
      <div className="v1-card-top">
        <SportChip sport={game.sport} />
        <div className="v1-card-head">
          <div className="v1-card-title">{game.title}</div>
          <div className="v1-card-when">{formatWhen(game.startsAt, game.endsAt, now)}</div>
        </div>
        {!(past && game.status === "open") && <StatusBadge kind="game" status={game.status} />}
      </div>
      <div className="v1-card-meta">
        <span className={cn("v1-meta", !game.locationText && "is-unset")}>
          <Icon name="location_on" size={16} className="v1-meta-ic" />
          {placeLine(game) || "Location not set"}
        </span>
        <SkillTag level={game.skillLevel} />
      </div>
      <Spots
        taken={game.confirmedCount}
        capacity={game.capacity}
        cancelled={game.status === "cancelled"}
        past={past}
      />
      <div className="v1-card-foot">
        <div className="v1-going">
          {/* going is only the first 3, so the stack would announce its own count */}
          <span aria-hidden>
            <AvatarStack names={game.going.map((p) => p.name)} />
          </span>
          <span className="v1-going-n">
            <b>{game.confirmedCount}</b> going
          </span>
        </div>
        <div className="v1-badges">
          {hasUnseenChange(game) && (
            <Badge variant={CHANGED_BADGE.className}>{CHANGED_BADGE.label}</Badge>
          )}
          {badge && <StatusBadge kind="viewer" status={badge} />}
          {pending > 0 && (
            <Badge variant={PARTICIPATION_BADGE.requested.className}>{waitingCount(game)}</Badge>
          )}
          {requests && actionable && game.viewer.role === "organizer" && pending === 0 && (
            <span className="v1-going-n">{nothingPending(game)}</span>
          )}
        </div>
      </div>
    </Card>
  );
}
