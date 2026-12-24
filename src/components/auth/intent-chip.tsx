import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { avatarUrl, type AvatarKey } from "@/lib/profile/avatars";
import { cn } from "@/lib/ui/cn";
import type { IconName } from "@/lib/ui/icon-names";

// `Chip` from the handoff, with an icon that turns into a check when the chip is on, so the
// chip keeps its width. The page holds what is picked.
export function IntentChip({
  label,
  icon,
  on,
  onToggle,
}: {
  label: string;
  icon: IconName;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn("chip", on && "is-on")}
      onClick={onToggle}
    >
      <Icon name={on ? "check" : icon} size={20} />
      {label}
    </button>
  );
}

// One set of avatars. A tap gives one of its faces by chance, and shows it; another tap takes it
// back.
export function AvatarChip({
  label,
  from,
  picked,
  onPick,
}: {
  label: string;
  from: readonly AvatarKey[];
  picked: AvatarKey | null; // from any set
  onPick: (avatar: AvatarKey | null) => void;
}) {
  const mine = picked && from.includes(picked) ? picked : null;
  return (
    <button
      type="button"
      aria-pressed={mine !== null}
      className={cn("chip is-face", mine && "is-on")}
      onClick={() => onPick(mine ? null : from[Math.floor(Math.random() * from.length)])}
    >
      <Avatar picture={avatarUrl(mine ?? from[0])} className="chip-face" />
      {label}
    </button>
  );
}

// `ChipGroup`: a labelled cluster of chips (`.chip-group` → label + `.chip-wrap`).
export function ChipGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="chip-group" role="group" aria-label={label}>
      <div className="chip-grouplabel" aria-hidden>
        {label}
      </div>
      <div className="chip-wrap">{children}</div>
    </div>
  );
}
