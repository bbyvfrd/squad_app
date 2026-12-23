import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/ui/icon-names";
import { cn } from "@/lib/ui/cn";

// Port of Banner (design-handoff/core-loop/v1-shared.jsx): a read only state notice.
export function Banner({
  id,
  tone,
  icon,
  title,
  msg,
}: {
  id?: string;
  tone: "error" | "neutral";
  icon: IconName;
  title: string;
  msg?: string;
}) {
  return (
    <div id={id} className={cn("v1-banner", tone === "neutral" && "is-neutral")}>
      <span className="v1-banner-ic">
        <Icon name={icon} size={16} />
      </span>
      <div>
        <div className="v1-banner-title">{title}</div>
        {msg && <div className="v1-banner-msg">{msg}</div>}
      </div>
    </div>
  );
}
