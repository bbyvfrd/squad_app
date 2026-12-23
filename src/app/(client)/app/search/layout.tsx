import { PageTopbar } from "@/components/booking/page-topbar";
import { SearchField } from "@/components/search/search-field";
import { FilteredList, FilterScope } from "@/components/ui/filter-scope";

// The top bar and the box, above every state of the results. They sit in a layout so that
// the box stays put, focus included, while what is below it changes.
export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="v1-scroll">
      <PageTopbar title="Search" backHref="/app" />
      <FilterScope>
        <SearchField />
        <FilteredList>{children}</FilteredList>
      </FilterScope>
    </div>
  );
}
