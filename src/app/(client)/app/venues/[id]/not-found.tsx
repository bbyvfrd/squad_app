import { VenueGone } from "@/components/venues/venue-gone";

// A malformed id, or an unknown or removed venue.
export default function VenueNotFound() {
  return (
    <VenueGone backHref="/app/venues" sub="Its owner may have removed it." action="Browse venues" />
  );
}
