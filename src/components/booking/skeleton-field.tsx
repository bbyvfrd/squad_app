import { Skeleton } from "@/components/ui/skeleton";
import { SPORT_KEYS } from "@/lib/booking/types";
import { V1Field } from "./v1-field";

// One field of a loading form: the label and the help are the real ones, and `children` or
// a box stands for the control.
export function SkeletonField({
  children,
  height = 56,
  ...field
}: Omit<React.ComponentProps<typeof V1Field>, "group" | "children" | "error"> & {
  children?: React.ReactNode;
  height?: number;
}) {
  return (
    <V1Field {...field} group>
      {() => children ?? <Skeleton style={{ height, borderRadius: 14 }} />}
    </V1Field>
  );
}

// The shape of SportGrid.
export const SkeletonSportGrid = () => (
  <div className="v1-sportgrid">
    {SPORT_KEYS.map((k) => (
      <Skeleton key={k} style={{ height: 78, borderRadius: 14 }} />
    ))}
  </div>
);
