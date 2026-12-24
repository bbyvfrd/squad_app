import { SkeletonField, SkeletonSportGrid } from "@/components/booking/skeleton-field";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

// The shape of CreateGameForm, with the sport as tiles or, in an edit, as one line.
export function GameFormSkeleton({ editing }: { editing?: boolean }) {
  return (
    <>
      <div className="v1-form">
        {editing ? (
          <div className="v1-field">
            <div className="v1-label">Sport</div>
            <div className="v1-fixed">
              <Skeleton style={{ width: 40, height: 40, borderRadius: 11 }} />
              <SkeletonText width={90} />
            </div>
            <div className="v1-hint">
              <SkeletonText width="80%" />
            </div>
          </div>
        ) : (
          <SkeletonField name="sport" label="Sport" required>
            <SkeletonSportGrid />
          </SkeletonField>
        )}
        <SkeletonField name="title" label="Title" required />
        <SkeletonField name="date" label="Date" required />
        <div className="v1-two">
          <SkeletonField name="start" label="Start time" required />
          <SkeletonField name="end" label="End time" />
        </div>
        <SkeletonField name="capacity" label="Capacity" required height={54} />
        <SkeletonField name="location" label="Location" height={62} />
        <SkeletonField name="level" label="Skill level" height={80} />
        <SkeletonField name="notes" label="Notes" height={102} />
      </div>
      <div className="v1-formfoot">
        <Skeleton className="block" style={{ height: 52, borderRadius: 14 }} />
      </div>
    </>
  );
}
