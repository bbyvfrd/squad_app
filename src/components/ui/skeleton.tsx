import { cn } from "@/lib/ui/cn";

export function Skeleton({
  shape,
  className,
  style,
}: {
  shape?: "line" | "circle";
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={cn("sq-skeleton", shape && `sq-skeleton-${shape}`, className)}
      style={style}
      aria-hidden
    />
  );
}

// Stands for one line of text. Put it inside the element that styles that text: it is as
// tall as one of its lines, so nothing moves when the words arrive.
export function SkeletonText({ width }: { width: number | string }) {
  return (
    <span className="flex max-w-full items-center" style={{ width, height: "1lh" }} aria-hidden>
      <Skeleton shape="line" style={{ flex: 1, height: "0.72em" }} />
    </span>
  );
}
