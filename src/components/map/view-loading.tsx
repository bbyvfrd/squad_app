"use client";

import { useSearchParams } from "next/navigation";
import { readView } from "@/lib/ui/list-url";
import { ListHeadSkeleton } from "./list-head";

// The placeholder of a list that can also be a map: loading screens get no searchParams, so
// it reads the address itself.
export function ViewLoading({ children }: { children: React.ReactNode }) {
  const map = readView(new URLSearchParams(useSearchParams())) === "map";
  return (
    <>
      <ListHeadSkeleton />
      {map ? (
        <div className="mp-stage">
          <div className="mp-focus">
            <div className="mp-frame" />
          </div>
        </div>
      ) : (
        children
      )}
    </>
  );
}
