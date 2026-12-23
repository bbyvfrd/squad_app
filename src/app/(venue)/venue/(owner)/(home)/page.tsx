import { redirect } from "next/navigation";
import { Banner } from "@/components/booking/banner";
import { EmptyBlock } from "@/components/booking/empty-block";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { OwnerHeader } from "@/components/venues/owner-header";
import { VenueCard } from "@/components/venues/venue-card";
import { isAuthError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { getVenueProfile, listMyVenues } from "@/lib/venues/reads";
import { VENUE_CAP, type VenueSummary } from "@/lib/venues/types";

export const dynamic = "force-dynamic";

// Port of Dashboard (design/screens/venues/screens-venues-v1.jsx, board 62).
export default async function OwnerHome() {
  const user = await requireUser();
  const [venues, profile] = await Promise.all([
    listMyVenues(user.id).catch((e: unknown) => {
      // The layout redirects this account, but the page renders at the same time. Setup
      // sends a player on to /app.
      if (isAuthError(e) && e.code === "WRONG_ACCOUNT_TYPE") redirect("/venue/setup");
      throw e;
    }),
    getVenueProfile(user.id),
  ]);
  return (
    <div className="v1-scroll">
      <OwnerHeader businessName={profile?.businessName ?? ""} email={user.email} />
      {venues.length === 0 ? (
        <EmptyBlock icon="stadium" title="No venues yet" sub="Add one so players can find it.">
          <AddVenue />
        </EmptyBlock>
      ) : (
        <>
          <div className="vv-addwrap">
            {venues.length < VENUE_CAP ? (
              <AddVenue />
            ) : (
              <Banner
                tone="neutral"
                icon="info"
                title={`You have ${VENUE_CAP} venues, the most you can list`}
                msg="Remove one to add another."
              />
            )}
          </div>
          <div className="v1-listhead">
            <h2 className="v1-listhead-title">
              {venues.length} of {VENUE_CAP} venues
            </h2>
          </div>
          <div className="v1-list">
            {venues.map((v) => (
              <OwnerCard key={v.id} venue={v} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function AddVenue() {
  return (
    <ButtonLink href="/venue/listings/new">
      <Icon name="add" size={20} />
      Add venue
    </ButtonLink>
  );
}

function OwnerCard({ venue }: { venue: VenueSummary }) {
  const edit = `/venue/listings/${venue.id}/edit`;
  const named = <span className="sr-only">{venue.name}</span>;
  return (
    <div className="vv-own">
      <VenueCard venue={venue} />
      <div className="vv-own-actions">
        <ButtonLink variant="outline" size="sm" href={`${edit}?view=preview`}>
          <Icon name="visibility" size={16} />
          <span>Preview {named}</span>
        </ButtonLink>
        <ButtonLink variant="outline" size="sm" href={edit}>
          <Icon name="edit" size={16} />
          <span>Edit {named}</span>
        </ButtonLink>
      </div>
    </div>
  );
}
