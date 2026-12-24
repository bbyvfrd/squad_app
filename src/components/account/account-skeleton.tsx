import { PageTopbar } from "@/components/booking/page-topbar";
import { SectionHead } from "@/components/booking/section-head";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

// The account page's shape, with the words that are the same for everyone in place.
export function AccountSkeleton({ backHref, blocked }: { backHref: string; blocked?: boolean }) {
  return (
    <div className="v1-scroll">
      <PageTopbar title="Account and security" backHref={backHref} />
      <SectionHead title="Sign-in" />
      <div className="v1-rows">
        <Row title="Email" value />
        <Row title="Password" value />
      </div>
      {blocked && (
        <>
          <SectionHead title="Blocked players" />
          <p className="ac-note">
            <SkeletonText width="86%" />
          </p>
        </>
      )}
      <SectionHead title="Your account" />
      <Row title="Delete account" />
    </div>
  );
}

const Row = ({ title, value }: { title: string; value?: boolean }) => (
  <div className="v1-opt">
    <Skeleton style={{ width: 40, height: 40, borderRadius: 12 }} />
    <span className="v1-opt-title">
      {title}
      {value && (
        <span className="ac-value">
          <SkeletonText width="52%" />
        </span>
      )}
    </span>
  </div>
);
