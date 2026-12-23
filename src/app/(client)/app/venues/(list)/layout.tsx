import { FilteredList, FilterScope } from "@/components/ui/filter-scope";
import { VenueFilters } from "@/components/venues/venue-filters";
import { listCities } from "@/lib/venues/reads";

// The Venues tab's heading and filters, above every state of the list. They sit in a layout
// so that the search box stays put, focus included, while the list below it changes.
export default async function VenuesLayout({ children }: { children: React.ReactNode }) {
  // If this fails the list most likely does too, and its error screen offers to try again.
  const cities = await listCities().catch(() => []);
  return (
    <div className="v1-scroll">
      <FilterScope>
        <VenueFilters cities={cities} />
        <FilteredList>{children}</FilteredList>
      </FilterScope>
    </div>
  );
}
