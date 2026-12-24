import { EmptyBlock } from "@/components/booking/empty-block";
import { PageTopbar } from "@/components/booking/page-topbar";
import { ButtonLink } from "@/components/ui/button";

// A malformed id, a deleted game, or someone else's manage page. The look of VenueGone
// (components/venues/venue-gone.tsx).
export default function GameNotFound() {
  return (
    <div className="v1-scroll is-flush">
      <PageTopbar title="Game" backHref="/app/games" />
      <div className="vv-gone">
        <EmptyBlock
          icon="event_busy"
          title="This game is not available"
          sub="It may have been removed."
        >
          <ButtonLink variant="outline" href="/app/games">
            Browse games
          </ButtonLink>
        </EmptyBlock>
      </div>
    </div>
  );
}
