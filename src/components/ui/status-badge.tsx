import type { ViewerBadgeKey } from "@/lib/booking/view";
import {
  GAME_BADGE,
  PARTICIPATION_BADGE,
  VIEWER_BADGE,
  type GameStatus,
  type ParticipationStatus,
} from "@/lib/ui/mappings";
import { Badge } from "./badge";

type StatusBadgeProps =
  | { kind: "participation"; status: ParticipationStatus; className?: string }
  | { kind: "game"; status: GameStatus; className?: string }
  | { kind: "viewer"; status: ViewerBadgeKey; className?: string };

function badgeSpec(props: StatusBadgeProps) {
  switch (props.kind) {
    case "participation":
      return PARTICIPATION_BADGE[props.status];
    case "game":
      return GAME_BADGE[props.status];
    case "viewer":
      return VIEWER_BADGE[props.status];
  }
}

export function StatusBadge(props: StatusBadgeProps) {
  const spec = badgeSpec(props);
  return (
    <Badge variant={spec.className} className={props.className}>
      {spec.label}
    </Badge>
  );
}
