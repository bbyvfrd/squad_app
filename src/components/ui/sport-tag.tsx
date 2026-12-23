import { cn } from "@/lib/ui/cn";
import { SPORT_UI, type SportKey } from "@/lib/ui/mappings";
import { Icon } from "./icon";

// A sport's name on its own tint (.sqapp-sport-tag in globals.css). Identity, never status.
export function SportTag({ sport }: { sport: SportKey }) {
  const ui = SPORT_UI[sport];
  return (
    <span className={cn("sqapp-sport-tag", ui.className)}>
      <Icon name={ui.icon} size={16} />
      {ui.label}
    </span>
  );
}
