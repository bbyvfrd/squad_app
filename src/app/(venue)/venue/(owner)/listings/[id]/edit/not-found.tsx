import { VenueGone } from "@/components/venues/venue-gone";

// A malformed id, a removed listing, or someone else's.
export default function ListingNotFound() {
  return <VenueGone backHref="/venue" sub="It may have been removed." action="Your venues" />;
}
