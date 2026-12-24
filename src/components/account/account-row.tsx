import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/ui/cn";
import type { IconName } from "@/lib/ui/icon-names";

// One thing to change, as a row that opens its sheet.
export function AccountRow({
  icon,
  title,
  value,
  danger,
  onClick,
}: {
  icon: IconName;
  title: string;
  value?: string; // what it is now
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cn("v1-opt", danger && "is-danger")}
      aria-haspopup="dialog"
      onClick={onClick}
    >
      <span className="v1-opt-ic">
        <Icon name={icon} size={20} />
      </span>
      <span className="v1-opt-title">
        {title}
        {value && <span className="ac-value">{value}</span>}
      </span>
      <Icon name="chevron_right" size={20} className="v1-row-go" />
    </button>
  );
}
