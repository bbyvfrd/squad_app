import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/ui/icon-names";

// Port of EmptyBlock (design/screens/core-loop/v1-shared.jsx). The title is an h2:
// it sits directly under a screen's h1.
export function EmptyBlock({
  icon,
  title,
  sub,
  children,
}: {
  icon: IconName;
  title: string;
  sub?: string;
  children?: React.ReactNode; // the actions
}) {
  return (
    <div className="hm-empty">
      <div className="hm-empty-ic">
        <Icon name={icon} size={32} />
      </div>
      <h2 className="hm-empty-title">{title}</h2>
      {sub && <p className="hm-empty-sub">{sub}</p>}
      {children && <div className="hm-empty-actions">{children}</div>}
    </div>
  );
}
