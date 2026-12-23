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
import { viewerBadge } from "@/lib/booking/view";
import { cn } from "@/lib/ui/cn";
import { PARTICIPATION_BADGE } from "@/lib/ui/mappings";

// Port of GameCard (design-handoff/core-loop/v1-shared.jsx): the Games list, Home's
// open games and My games. The whole card is one link, so nothing inside it may be
// interactive.
export function GameCard({ game, past }: { game: GameSummary; past?: boolean }) {
  const badge = viewerBadge(game.viewer);
  return (
    <Card href={`/app/games/${game.id}`} className={cn("v1-card", past && "is-past")}>
      <div className="v1-card-top">
        <SportChip sport={game.sport} />
        <div className="v1-card-head">
          <div className="v1-card-title">{game.title}</div>
          <div className="v1-card-when">{formatWhen(game.startsAt, game.endsAt)}</div>
        </div>
        <StatusBadge kind="game" status={game.status} />
      </div>
      <div className="v1-card-meta">
        <span className={cn("v1-meta", !game.locationText && "is-unset")}>
          <Icon name="location_on" size={16} className="v1-meta-ic" />
          {game.locationText || "Location not set"}
        </span>
        <SkillTag level={game.skillLevel} />
      </div>
      <Spots
        taken={game.confirmedCount}
        capacity={game.capacity}
        cancelled={game.status === "cancelled"}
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
          {!!game.pendingCount && (
            <Badge variant={PARTICIPATION_BADGE.requested.className}>
              {game.pendingCount} pending
            </Badge>
          )}
          {badge && <StatusBadge kind="viewer" status={badge} />}
        </div>
      </div>
    </Card>
  );
}
