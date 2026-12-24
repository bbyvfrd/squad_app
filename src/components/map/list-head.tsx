import { EmptyBlock } from "@/components/booking/empty-block";
import { buttonClass } from "@/components/ui/button";
import { FilterLink } from "@/components/ui/filter-scope";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import type { ListView } from "@/lib/ui/list-url";

// The line above the Games and Venues results: how many there are, and the way to the same
// results as a map, or back as a list.
export function ListHead({
  title,
  sub,
  view,
  otherHref,
}: {
  title: string;
  sub: string;
  view?: ListView;
  otherHref: string; // the same filters in the other view
}) {
  const other = view === "map" ? "list" : "map";
  return (
    <div className="v1-listhead has-view">
      <div>
        <h2 className="v1-listhead-title">{title}</h2>
        <span className="v1-listhead-count">{sub}</span>
      </div>
      <FilterLink href={otherHref} className="mp-switch" aria-label={`Show ${other}`}>
        <Icon name={other} size={20} />
        {other === "map" ? "Map" : "List"}
      </FilterLink>
    </div>
  );
}

// What the map view says under the count: a place without an exact spot isn't there.
export const onTheMap = (shown: number, total: number): string =>
  shown >= total ? "On the map" : `${shown} of ${total} on the map`;

// There are results, and none has an exact spot.
export function NotOnTheMap({ listHref, children }: { listHref: string; children: string }) {
  return (
    <EmptyBlock icon="map" title="Not on the map yet" sub={children}>
      <FilterLink href={listHref} className={buttonClass({ variant: "outline" })}>
        Show list
      </FilterLink>
    </EmptyBlock>
  );
}

export function ListHeadSkeleton() {
  return (
    <div className="v1-listhead has-view">
      <div>
        <Skeleton shape="line" style={{ width: 110, height: 16, margin: "2px 0 8px" }} />
        <Skeleton shape="line" style={{ width: 72 }} />
      </div>
      <Skeleton style={{ width: 88, height: 44, borderRadius: 99 }} />
    </div>
  );
}
