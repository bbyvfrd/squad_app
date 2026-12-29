import type { Metadata } from "next";
import { EmptyBlock } from "@/components/booking/empty-block";
import { ReturnHere } from "@/components/booking/list-return";
import { ListHead, NotOnTheMap, onTheMap } from "@/components/map/list-head";
import { VenuesMap } from "@/components/map/venues-map";
import { buttonClass, ButtonLink } from "@/components/ui/button";
import { FilterLink } from "@/components/ui/filter-scope";
import { Icon } from "@/components/ui/icon";
import { CreateGameHere, VenueBigCard } from "@/components/venues/venue-card";
import { requirePlayer } from "@/lib/auth/guards";
import { getStartingCity } from "@/lib/booking/reads";
import { toSearchParams, type PageParams } from "@/lib/ui/list-url";
import { isVenueError } from "@/lib/venues/errors";
import { readVenueFilters, toVenueQuery, venuesHref } from "@/lib/venues/filters";
import { countVenues, listCities, listVenues, listVenuesOnMap } from "@/lib/venues/reads";

export const metadata: Metadata = { title: "Venues" };
export const dynamic = "force-dynamic";

// The list of VenuesTab (design/screens/venues, board 50), under the heading and filters in
// layout.tsx, as a list or as a map (maps spec). This lives in the (list) group so its layout, loading and error screens don't
// cover /app/venues/[id].
export default async function VenuesPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  const user = await requirePlayer();
  const params = await searchParams;
  const cities = await listCities();
  const filters = readVenueFilters(toSearchParams(params), cities);
  const asked = toVenueQuery(filters);
  const { sort } = filters;
  const onMap = filters.view === "map";
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;

  // As on Games: a stale, hand-edited or exhausted cursor shows the first page.
  async function readPage() {
    const later = cursor
      ? await listVenues({ ...asked, sort, cursor }).catch((e: unknown) => {
          if (isVenueError(e) && e.code === "INVALID_INPUT") return null;
          throw e;
        })
      : null;
    return later?.items.length ? later : listVenues({ ...asked, sort });
  }
  const [{ items, nextCursor }, total, city] = await Promise.all([
    onMap
      ? listVenuesOnMap(asked).then((venues) => ({ items: venues, nextCursor: null }))
      : readPage(),
    countVenues(asked),
    onMap ? getStartingCity(user.id) : null,
  ]);

  // on the map there can be venues without a pin
  const empty = items.length === 0 && (!onMap || total === 0);
  const none = empty && Object.values(asked).every((value) => !value); // no venues at all
  const result = empty
    ? none
      ? "No venues yet"
      : "No venues match"
    : `${total} ${total === 1 ? "venue" : "venues"}`;

  return (
    <>
      {/* a changed filter keeps this element, so its new text is read out */}
      <p role="status" className="sr-only">
        {result}
      </p>
      {none ? (
        <EmptyBlock icon="stadium" title={result} sub="You can still create a game at any place.">
          <ButtonLink href="/app/games/new">
            <Icon name="add" size={20} />
            Create game
          </ButtonLink>
        </EmptyBlock>
      ) : empty ? (
        <EmptyBlock icon="search_off" title={result} sub="Try a shorter search or fewer filters.">
          <FilterLink
            href={venuesHref({ view: filters.view })}
            className={buttonClass({ variant: "outline" })}
          >
            Clear filters
          </FilterLink>
        </EmptyBlock>
      ) : (
        <>
          <ListHead
            title={result}
            sub={onMap ? onTheMap(items.length, total) : sort ? "Lowest price" : "A to Z"}
            view={filters.view}
            otherHref={venuesHref({ ...filters, view: onMap ? undefined : "map" })}
          />
          {onMap ? (
            items.length ? (
              <VenuesMap
                venues={items}
                href={venuesHref(filters)}
                listHref={venuesHref({ ...filters, view: undefined })}
                home={cities.find((c) => c.key === city?.key)?.center ?? null}
              />
            ) : (
              <NotOnTheMap listHref={venuesHref({ ...filters, view: undefined })}>
                The venues didn&apos;t mark their exact spot.
              </NotOnTheMap>
            )
          ) : (
            <>
              <ReturnHere className="v1-list">
                {items.map((v) => (
                  <VenueBigCard key={v.id} venue={v} href={`/app/venues/${v.id}`}>
                    <CreateGameHere venue={v} />
                  </VenueBigCard>
                ))}
              </ReturnHere>
              {nextCursor && (
                <div className="mt-s3 grid">
                  <ButtonLink
                    variant="outline"
                    href={venuesHref({ ...filters, cursor: nextCursor })}
                  >
                    Show more
                  </ButtonLink>
                </div>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
