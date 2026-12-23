"use client";

import { useEffect, useId, useRef } from "react";
import { buttonClass } from "@/components/ui/button";
import { FilterLink } from "@/components/ui/filter-scope";

// One kind of result, and the way to more of it.
export function ResultGroup({
  title,
  order,
  shown,
  more,
  moreHref,
  children,
}: {
  title: string;
  order: string;
  shown: number;
  more: boolean; // there are more than are shown
  moreHref?: string; // none = as far as it goes
  children: React.ReactNode; // one element for each result
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const before = useRef<number>(null); // how many there were when more were asked for

  // Show more can go away with its last results, and the focus with it. The first new one
  // takes it.
  useEffect(() => {
    const at = before.current;
    before.current = null;
    if (at === null || shown <= at) return;
    const added = list.current?.children[at];
    if (added instanceof HTMLElement) added.focus({ preventScroll: true });
  }, [shown]);

  if (shown === 0) return null;
  const what = title.toLowerCase();
  return (
    <section className="se-group" aria-labelledby={id}>
      <div className="v1-listhead">
        <h2 id={id} className="v1-listhead-title">
          {title}
        </h2>
        <span className="v1-listhead-count">{order}</span>
      </div>
      <div ref={list} className="v1-list">
        {children}
      </div>
      {moreHref ? (
        <div className="mt-s3 grid">
          <FilterLink
            href={moreHref}
            inPlace
            className={buttonClass({ variant: "outline" })}
            onClick={() => {
              before.current = shown;
            }}
          >
            Show more {what}
          </FilterLink>
        </div>
      ) : (
        more && (
          <p className="v1-more">
            Showing the first {shown} {what}. Type more to narrow it down.
          </p>
        )
      )}
    </section>
  );
}
