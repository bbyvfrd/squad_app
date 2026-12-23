import { IconLink } from "@/components/ui/icon-button";

// Port of Topbar (design/screens/core-loop/v1-shared.jsx): the back link and the
// screen's one h1 on pushed screens (create, manage, my games).
// `titleId` lets a screen that swaps its content move the focus to the heading.
export function PageTopbar({
  title,
  titleId,
  backHref,
}: {
  title: string;
  titleId?: string;
  backHref: string;
}) {
  return (
    <div className="v1-topbar">
      <IconLink href={backHref} icon="arrow_back" label="Back" className="v1-back" />
      <h1 className="v1-topbar-title" id={titleId} tabIndex={titleId ? -1 : undefined}>
        {title}
      </h1>
    </div>
  );
}
