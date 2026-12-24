import { Pager } from "@/components/auth/pager";
import { SkeletonField } from "@/components/booking/skeleton-field";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";

// The shape of VenueSetupForm.
export default function Loading() {
  return (
    <div className="vv-setup">
      <div className="vv-setup-head">
        <Skeleton style={{ width: 44, height: 44, borderRadius: 13 }} />
        <Pager active={0} count={2} />
      </div>
      <h1>Set up your venue account</h1>
      <p className="vv-setup-sub">Two details, then you add your first venue.</p>
      <div className="v1-form">
        <SkeletonField name="businessName" label="Business name" required />
        <SkeletonField
          name="contactPhone"
          label="Phone"
          required
          hint="We fill it in on your listings. You can change it on each one."
        />
      </div>
      <div className="min-h-s2 flex-1" />
      <p className="vv-note">
        <Icon name="info" size={20} />
        <span>
          This account manages venues only. To play or organize games, sign up with another email.
        </span>
      </p>
      <Skeleton style={{ height: 56, borderRadius: 14 }} />
    </div>
  );
}
