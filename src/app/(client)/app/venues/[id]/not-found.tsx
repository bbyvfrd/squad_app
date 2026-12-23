import { EmptyBlock } from "@/components/booking/empty-block";
import { PageTopbar } from "@/components/booking/page-topbar";
import { ButtonLink } from "@/components/ui/button";

// A malformed id, or an unknown or removed venue (VenueGone in
// design/screens/venues/screens-venues-v1.jsx).
export default function VenueNotFound() {
  return (
    <div className="v1-scroll is-flush">
      <PageTopbar title="Venue" backHref="/app/venues" />
      <div className="vv-gone">
        <EmptyBlock
          icon="stadium"
          title="This venue is not available"
          sub="Its owner may have removed it."
        >
          <ButtonLink variant="outline" href="/app/venues">
            Browse venues
          </ButtonLink>
        </EmptyBlock>
      </div>
    </div>
  );
}
