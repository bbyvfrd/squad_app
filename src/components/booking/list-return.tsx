"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { IconLink } from "@/components/ui/icon-button";
import { forgetList, listBehind, rememberList } from "@/lib/ui/list-return";

// Goes around a list's items: opening one makes its Back button return here, filters
// included.
export function ReturnHere({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  // Back on a list, nothing is open. The same item reached another way starts afresh.
  useEffect(forgetList, []);
  return (
    <div
      className={className}
      onClickCapture={(e) => {
        const link = e.target instanceof Element ? e.target.closest("a") : null;
        if (link) rememberList(link.pathname, location.pathname + location.search);
      }}
    >
      {children}
    </div>
  );
}

const never = () => () => {};

// The Back button of an item: to the list it was opened from, or else to `fallback`. The
// server can't know the list, so its HTML has the fallback.
export function BackToList({ fallback }: { fallback: string }) {
  const item = usePathname();
  const href = useSyncExternalStore(
    never,
    () => listBehind(item) ?? fallback,
    () => fallback,
  );
  return <IconLink href={href} icon="arrow_back" label="Back" className="v1-back" />;
}
