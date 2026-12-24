"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { IconLink } from "@/components/ui/icon-button";
import { forgetWay, pageBehind, rememberOpening } from "@/lib/ui/list-return";

// Goes around a list's items, or the links from one item to another (`inItem`): opening one
// makes its Back button return here, filters included.
export function ReturnHere({
  inItem = false,
  className,
  children,
}: {
  inItem?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  // Back on a list, nothing is open. The same item reached another way starts afresh. An
  // item is itself on the way, so it forgets nothing.
  useEffect(() => {
    if (!inItem) forgetWay();
  }, [inItem]);
  return (
    <div
      className={className}
      onClickCapture={(e) => {
        const link = e.target instanceof Element ? e.target.closest("a") : null;
        if (link) rememberOpening(link.pathname, location.pathname + location.search);
      }}
    >
      {children}
    </div>
  );
}

const never = () => () => {};

// The Back button of an item: to the list or item it was opened from, or else to `fallback`.
// The server can't know that page, so its HTML has the fallback.
export function BackToList({ fallback }: { fallback: string }) {
  const item = usePathname();
  const href = useSyncExternalStore(
    never,
    () => pageBehind(item) ?? fallback,
    () => fallback,
  );
  return <IconLink href={href} icon="arrow_back" label="Back" className="v1-back" />;
}
