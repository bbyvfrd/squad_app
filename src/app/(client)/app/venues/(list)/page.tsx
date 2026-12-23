import { EmptyBlock } from "@/components/booking/empty-block";
import { ButtonLink } from "@/components/ui/button";
import { VenueCard } from "@/components/venues/venue-card";
import { requirePlayer } from "@/lib/auth/guards";
import { isVenueError } from "@/lib/venues/errors";
import { readVenueFilters, venuesHref } from "@/lib/venues/filters";
import { listCities, listVenues } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";

// The list of VenuesTab (design/screens/venues, board 50), under the heading and filters in
// layout.tsx. This lives in the (list) group so its layout, loading and error screens don't
// cover /app/venues/[id].
export default async function VenuesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePlayer();
  const params = await searchParams;
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([name, value]) =>
      [value ?? []].flat().map((v): [string, string] => [name, v]),
    ),
  );
  const filters = readVenueFilters(query, await listCities());
  const { sport, city, q } = filters;
  const asked = { sport, city: city?.key, q };
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;
  // As on Games: a stale, hand-edited or exhausted cursor shows the first page.
  const later = cursor
    ? await listVenues({ ...asked, cursor }).catch((e: unknown) => {
        if (isVenueError(e) && e.code === "INVALID_INPUT") return null;
        throw e;
      })
    : null;
  const paged = !!later?.items.length;
  const { items, nextCursor } = paged ? later! : await listVenues(asked);
  // listVenues returns one page, so its length is a total only if it is the only one
  const complete = !paged && !nextCursor;

  if (items.length === 0) {
    return sport || city || q ? (
      <EmptyBlock
        icon="search_off"
        title="No venues match"
        sub="Try another sport or city, or a shorter search."
      >
        <ButtonLink variant="outline" href="/app/venues">
          Clear filters
        </ButtonLink>
      </EmptyBlock>
    ) : (
      <EmptyBlock icon="stadium" title="No venues yet" sub="Nothing is listed here so far." />
    );
  }

  return (
    <>
      <div className="v1-listhead">
        <h2 className="v1-listhead-title">
          {complete ? `${items.length} ${items.length === 1 ? "venue" : "venues"}` : "Venues"}
        </h2>
        <span className="v1-listhead-count">A to Z</span>
      </div>
      <div className="v1-list">
        {items.map((v) => (
          <VenueCard key={v.id} venue={v} href={`/app/venues/${v.id}`} />
        ))}
      </div>
      {nextCursor && (
        <div className="mt-s3 grid">
          <ButtonLink variant="outline" href={venuesHref({ ...filters, cursor: nextCursor })}>
            Show more
          </ButtonLink>
        </div>
      )}
    </>
  );
}
