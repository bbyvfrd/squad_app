import { cn } from "@/lib/ui/cn";
import { SPORT_UI, type SportKey } from "@/lib/ui/mappings";
import { Icon } from "./icon";

export function SportChip({ sport, className }: { sport: SportKey; className?: string }) {
  const ui = SPORT_UI[sport];
  return (
    <span className={cn("sq-sportchip", ui.className, className)} title={ui.label}>
      <Icon name={ui.icon} size={20} label={ui.label} />
    </span>
  );
}

// A venue's cover: its first sport on its tint (.sqapp-sport-cover in globals.css), sized
// by the caller's class. Decorative: the card names the sport.
export function SportCover({ sport, className }: { sport: SportKey; className?: string }) {
  const ui = SPORT_UI[sport];
  return (
    <span className={cn("sqapp-sport-cover", ui.className, className)}>
      <Icon name={ui.icon} size={32} />
    </span>
  );
}

// A surface washed in the sport's identity hue (the game detail hero band). The
// canonical sport class carries the hue; the tint itself is a Plan 09 bridge rule
// in globals.css (.sqapp-sport-tint). Identity, never status.
export function SportTint({
  sport,
  className,
  children,
}: {
  sport: SportKey;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("sqapp-sport-tint", SPORT_UI[sport].className, className)}>{children}</div>
  );
}

// The large sport tile that sits on a SportTint band (.sqapp-sport-glyph in
// globals.css). Decorative: the screen names the sport next to it.
export function SportGlyph({
  sport,
  size = 48,
  className,
}: {
  sport: SportKey;
  size?: 24 | 48; // of the icon; the caller's class sizes the tile
  className?: string;
}) {
  const ui = SPORT_UI[sport];
  return (
    <span className={cn("sqapp-sport-glyph", ui.className, className)}>
      <Icon name={ui.icon} size={size} />
    </span>
  );
}
