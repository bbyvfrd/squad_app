import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import type { GameSummary } from "@/lib/booking/types";
import { GameCard } from "./game-card";
import { ReturnHere } from "./list-return";
import { SkeletonCard } from "./skeleton-card";

// Opens Create game with this game's details and next week's date.
export function PlayAgainLink({ game }: { game: Pick<GameSummary, "id" | "title"> }) {
  return (
    <ButtonLink href={`/app/games/new?again=${game.id}`} variant="outline" className="w-full">
      <Icon name="refresh" size={20} />
      Play again <span className="sr-only">{game.title}</span>
    </ButtonLink>
  );
}

// A past game its organizer can copy. The card is one link and may hold no other, so the
// button is its sibling, laid over the space the card leaves at its foot.
export function PlayAgainCard({ game, now }: { game: GameSummary; now: string }) {
  return (
    <div className="v1-replay">
      <GameCard game={game} past now={now} />
      <ReturnHere inItem className="v1-replay-action">
        <PlayAgainLink game={game} />
      </ReturnHere>
    </div>
  );
}

export function SkeletonPlayAgainCard() {
  return (
    <div className="v1-replay">
      <SkeletonCard />
      <div className="v1-replay-action">
        <Skeleton className="block" style={{ height: 44, borderRadius: 12 }} />
      </div>
    </div>
  );
}
