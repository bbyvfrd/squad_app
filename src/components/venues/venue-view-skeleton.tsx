// src/components/venues/venue-view-skeleton.tsx
import { SkeletonCard } from "@/components/booking/skeleton-card";
import { Icon } from "@/components/ui/icon";
import { IconLink } from "@/components/ui/icon-button";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

// The shape of VenueView, for a player or as the owner's preview.
export function VenueViewSkeleton({ backHref, preview }: { backHref: string; preview?: boolean }) {
  return (
    <div className="v1-scroll is-flush">
      {preview && (
        <div className="vv-previewbar">
          <Icon name="visibility" size={20} />
          <span>
            <b>Preview.</b> This is what players see.
          </span>
        </div>
      )}
      <div className="v1-hero bg-input">
        <div className="v1-hero-top">
          <IconLink href={backHref} icon="arrow_back" label="Back" className="v1-back" />
        </div>
        <div className="vv-hero-glyphs">
          <Skeleton className="v1-hero-glyph" style={{ borderRadius: 22 }} />
        </div>
      </div>

      <div className="v1-titleblock">
        <h1 className="v1-title">
          <span className="sr-only">Venue</span>
          <SkeletonText width={230} />
        </h1>
        <div className="vv-tags">
          <Skeleton style={{ width: 104, height: 30, borderRadius: 99 }} />
        </div>
      </div>

      <div className="v1-info">
        <InfoRow />
        <InfoRow />
        <InfoRow />
      </div>

      <p className="vv-note is-page">
        <Icon name="info" size={20} />
        <span>
          SQUAD doesn&apos;t book venues. The organizer arranges it with the venue directly.
        </span>
      </p>

      <SectionHead title="About this venue" />
      <div className="gd-about">
        <p>
          <SkeletonText width="95%" />
          <SkeletonText width="60%" />
        </p>
      </div>

      <SectionHead title="Open games here" />
      {preview ? (
        <p className="vv-quiet">Open games at your venue appear here.</p>
      ) : (
        <div className="vv-games">
          <SkeletonCard />
        </div>
      )}

      <div className="vv-updated">
        <SkeletonText width={120} />
      </div>
      <div className="v1-action">
        <Skeleton style={{ height: 52, borderRadius: 14 }} />
      </div>
    </div>
  );
}

const SectionHead = ({ title }: { title: string }) => (
  <div className="hm-sec">
    <h2 className="hm-sec-title">{title}</h2>
  </div>
);

const InfoRow = () => (
  <div className="v1-infocard">
    <Skeleton style={{ width: 42, height: 42, borderRadius: 12 }} />
    <div className="v1-info-body">
      <div className="v1-info-title">
        <SkeletonText width="65%" />
      </div>
      <div className="v1-info-sub">
        <SkeletonText width="35%" />
      </div>
    </div>
  </div>
);
