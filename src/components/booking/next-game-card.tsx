import { AvatarStack } from "@/components/ui/avatar-stack";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { SportGlyph, SportTint } from "@/components/ui/sport-chip";
import { SkeletonSpots, Spots } from "@/components/ui/spots";
import { StatusBadge } from "@/components/ui/status-badge";
import { bakuToday, formatDayHeading, formatTimeRange } from "@/lib/booking/time";
import type { GameSummary } from "@/lib/booking/types";
import { hasUnseenChange, placeLine, viewerBadge, waitingCount } from "@/lib/booking/view";
import { CHANGED_BADGE, PARTICIPATION_BADGE } from "@/lib/ui/mappings";

// Home's lead card: the soonest game the viewer has a spot in. It grows out of hm-upcoming
// on the older Home board, with the hero band of game detail, so that the day and the time
// are the first thing read. The whole card is one link.
export function NextGameCard({ game, now }: { game: GameSummary; now: string }) {
  const badge = viewerBadge(game);
  const pending = game.pendingCount ?? 0;
  const day = bakuToday(new Date(game.startsAt));
  return (
    <Card href={`/app/games/${game.id}`} className="hm-next">
      <SportTint sport={game.sport} className="hm-next-band">
        <div className="hm-next-when">
          <div className="hm-next-day">{formatDayHeading(day, now)}</div>
          <div className="hm-next-time">{formatTimeRange(game.startsAt, game.endsAt)}</div>
        </div>
        <SportGlyph sport={game.sport} size={24} className="hm-next-glyph" />
      </SportTint>
      <div className="hm-next-body">
        <div>
          <div className="hm-next-title">{game.title}</div>
          <div className="v1-meta hm-next-place">
            <Icon name="location_on" size={16} className="v1-meta-ic" />
            {placeLine(game) || "Location not set"}
          </div>
        </div>
        <Spots taken={game.confirmedCount} capacity={game.capacity} />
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
          </div>
        </div>
      </div>
    </Card>
  );
}

// The shape of a loading NextGameCard, in its own boxes so that both are equally tall.
export function SkeletonNextGame() {
  return (
    <Card className="hm-next">
      <div className="hm-next-band">
        <div className="hm-next-when">
          <div className="hm-next-day">
            <SkeletonText width={80} />
          </div>
          <div className="hm-next-time">
            <SkeletonText width={150} />
          </div>
        </div>
        <Skeleton className="hm-next-glyph" />
      </div>
      <div className="hm-next-body">
        <div>
          <div className="hm-next-title">
            <SkeletonText width="65%" />
          </div>
          <div className="v1-meta hm-next-place">
            <SkeletonText width={150} />
          </div>
        </div>
        <SkeletonSpots />
        <div className="v1-card-foot">
          <div className="v1-going">
            <Skeleton shape="circle" style={{ width: 31, height: 31 }} />
            <span className="v1-going-n">
              <SkeletonText width={52} />
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
