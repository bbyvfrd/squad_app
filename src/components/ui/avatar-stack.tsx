import type { Person } from "@/lib/booking/types";
import { cn } from "@/lib/ui/cn";
import { Avatar } from "./avatar";

export function AvatarStack({
  people,
  max = 4,
  className,
}: {
  people: Person[];
  max?: number;
  className?: string;
}) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div className={cn("sq-avatars", className)} aria-label={`${people.length} going`}>
      {shown.map((p) => (
        <Avatar key={p.id} picture={p.picture} className="sq-av" />
      ))}
      {extra > 0 && <div className="sq-av">+{extra}</div>}
    </div>
  );
}
