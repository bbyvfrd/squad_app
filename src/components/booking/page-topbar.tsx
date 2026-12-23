import { IconLink } from "@/components/ui/icon-button";

// Port of Topbar (design/screens/core-loop/v1-shared.jsx): the back link and the
// screen's one h1 on pushed screens (create, manage, my games).
export function PageTopbar({ title, backHref }: { title: string; backHref: string }) {
  return (
    <div className="v1-topbar">
      <IconLink href={backHref} icon="arrow_back" label="Back" className="v1-back" />
      <h1 className="v1-topbar-title">{title}</h1>
    </div>
  );
}
