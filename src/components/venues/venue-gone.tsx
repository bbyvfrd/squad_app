import { EmptyBlock } from "@/components/booking/empty-block";
import { PageTopbar } from "@/components/booking/page-topbar";
import { ButtonLink } from "@/components/ui/button";

// Port of VenueGone (design/screens/venues/screens-venues-v1.jsx, board 52), for the
// player's venue page and the owner's edit page.
export function VenueGone({
  backHref,
  sub,
  action,
}: {
  backHref: string;
  sub: string;
  action: string; // names where backHref leads
}) {
  return (
    <div className="v1-scroll is-flush">
      <PageTopbar title="Venue" backHref={backHref} />
      <div className="vv-gone">
        <EmptyBlock icon="stadium" title="This venue is not available" sub={sub}>
          <ButtonLink variant="outline" href={backHref}>
            {action}
          </ButtonLink>
        </EmptyBlock>
      </div>
    </div>
  );
}
