import { Link } from "@/components/ui/link";
import { Icon } from "@/components/ui/icon";

// A malformed id, a deleted game, or someone else's manage page: the design's
// EmptyBlock (design/screens/core-loop/v1-shared.jsx) with a way back to Games.
export default function GameNotFound() {
  return (
    <div className="v1-scroll">
      <div className="hm-empty">
        <div className="hm-empty-ic">
          <Icon name="event_busy" size={32} />
        </div>
        <h1 className="hm-empty-title">This game is not available.</h1>
        <Link href="/app/games" className="v1-sec-link mt-s4">
          Browse games
          <Icon name="chevron_right" size={16} />
        </Link>
      </div>
    </div>
  );
}
