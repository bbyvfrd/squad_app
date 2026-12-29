// src/components/venues/listing-form-skeleton.tsx
import { PageTopbar } from "@/components/booking/page-topbar";
import { SkeletonField, SkeletonSportGrid } from "@/components/booking/skeleton-field";
import { Skeleton } from "@/components/ui/skeleton";

// The shape of ListingForm.
export function ListingFormSkeleton({ editing }: { editing?: boolean }) {
  return (
    <div className="v1-scroll">
      <PageTopbar title={editing ? "Edit venue" : "Add venue"} backHref="/venue" />
      <div className="v1-form">
        <SkeletonField name="name" label="Name" required />
        <SkeletonField
          name="sports"
          label="Sports"
          required
          hint="Choose every sport people can play here."
        >
          <SkeletonSportGrid />
        </SkeletonField>
        <SkeletonField name="city" label="City" required />
        <SkeletonField name="address" label="Address" required hint="Street, number and area." />
        <SkeletonField
          name="spot"
          label="Exact spot"
          hint="Players see your venue on the map and get directions to it."
          height={56}
        />
        <SkeletonField
          name="phone"
          label="Phone"
          required
          hint="Players see this number and call it."
        />
        <SkeletonField
          name="price"
          label="Price from"
          hint="Your lowest price. Players check the exact price with you."
        />
        <SkeletonField
          name="amenities"
          label="Amenities"
          hint="Choose what your venue has."
          height={248}
        />
        <SkeletonField name="description" label="Description" height={127.5} />
        <SkeletonField
          name="photos"
          label="Photos"
          hint="Players swipe through them in the list and on your page. The first one is the cover."
          height={120}
        />
      </div>
      <div className="vv-formfoot">
        <Skeleton style={{ height: 52, borderRadius: 14 }} />
        <Skeleton style={{ height: 52, borderRadius: 14 }} />
        {editing && <Skeleton style={{ height: 52, borderRadius: 14 }} />}
      </div>
    </div>
  );
}
