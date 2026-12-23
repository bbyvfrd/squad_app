import { IconLink } from "@/components/ui/icon-button";
import { BackToList } from "./list-return";

// Port of Topbar (design/screens/core-loop/v1-shared.jsx): the back link and the
// screen's one h1 on pushed screens (create, manage, my games).
// `titleId` lets a screen that swaps its content move the focus to the heading.
export function PageTopbar({
  title,
  titleId,
  backHref,
  returns,
}: {
  title: string;
  titleId?: string;
  backHref: string;
  returns?: boolean; // Back leads to the ReturnHere it was opened from, if there is one
}) {
  return (
    <div className="v1-topbar">
      {returns ? (
        <BackToList fallback={backHref} />
      ) : (
        <IconLink href={backHref} icon="arrow_back" label="Back" className="v1-back" />
      )}
      <h1 className="v1-topbar-title" id={titleId} tabIndex={titleId ? -1 : undefined}>
        {title}
      </h1>
    </div>
  );
}
