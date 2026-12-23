"use client";

import { useEffect, useId, useState } from "react";
import { get } from "@/lib/api/client";
import { cn } from "@/lib/ui/cn";
import { Button } from "./button";
import { useFilterGo } from "./filter-scope";
import { Icon } from "./icon";
import { Sheet } from "./sheet";

// The filters of a list that don't fit above it: a button, and a sheet whose choices apply
// together. They know nothing of what is listed. The caller keeps the choices, fills them in
// when it opens the sheet, and says where they lead.

export function FilterButton({
  on,
  onClick,
}: {
  on: number; // how many groups of the sheet are on
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cn("sqapp-filterbtn", on > 0 && "is-active")}
      aria-label={on > 0 ? `Filters, ${on} on` : "Filters"}
      aria-haspopup="dialog"
      onClick={onClick}
    >
      <Icon name="tune" size={20} />
      {on > 0 && <span className="sqapp-filterbtn-n">{on}</span>}
    </button>
  );
}

type Noun = { one: string; many: string };

export function FilterSheet({
  open,
  onClose,
  onReset,
  href,
  countPath,
  noun,
  children,
}: {
  open: boolean;
  onClose: () => void; // closing applies nothing
  onReset: () => void; // clears the choices, and applies nothing either
  href: string; // the list with the choices
  countPath: string; // an /api/v1 path that answers { total } for them
  noun: Noun;
  children: React.ReactNode; // FilterGroups
}) {
  const go = useFilterGo();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filters"
      foot={
        <>
          <Button variant="outline" className="sqapp-filter-reset" onClick={onReset}>
            Reset
          </Button>
          <ShowButton
            countPath={countPath}
            noun={noun}
            onClick={() => {
              go(href);
              onClose();
            }}
          />
        </>
      }
    >
      <div className="sqapp-filter-groups">{children}</div>
    </Sheet>
  );
}

// Applies the choices. It says how many they leave, but never waits for that number.
function ShowButton({
  countPath,
  noun,
  onClick,
}: {
  countPath: string;
  noun: Noun;
  onClick: () => void;
}) {
  const { total, counting } = useTotal(countPath);
  const counted = total === null ? null : `${total} ${total === 1 ? noun.one : noun.many}`;
  return (
    <>
      <Button className="tabular-nums" onClick={onClick}>
        Show {counted ?? noun.many}
      </Button>
      <span role="status" aria-busy={counting} className="sr-only">
        {total === 0 ? `No ${noun.many} match` : counted}
      </span>
    </>
  );
}

// How long the last total stays while a new one is on its way. A quick answer then swaps
// one number for the other, and a slow one never leaves a wrong number on the button.
const STALE_MS = 300;

// The total at `path`, or null while it isn't known or when it could not be read. Only the
// answer to the latest path counts.
function useTotal(path: string): { total: number | null; counting: boolean } {
  const [answer, setAnswer] = useState<{ path?: string; total: number | null }>({ total: null });
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const late = setTimeout(() => setAnswer({ total: null }), STALE_MS);
    get(path, signal)
      .then((body) => (typeof body?.total === "number" ? body.total : null))
      .catch(() => null)
      .then((total) => {
        if (signal.aborted) return;
        clearTimeout(late);
        setAnswer({ path, total });
      });
    return () => {
      clearTimeout(late);
      controller.abort();
    };
  }, [path]);
  return { total: answer.total, counting: answer.path !== path };
}

// One named group of choices in the sheet.
export function FilterGroup({
  title,
  hint,
  className,
  children,
}: {
  title: string;
  hint?: string;
  className?: string; // of the choices, which wrap unless it says otherwise
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} aria-describedby={hint && `${id}-hint`}>
      <div id={id} className="sqapp-filter-title">
        {title}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="sqapp-filter-hint">
          {hint}
        </p>
      )}
      <div className={cn("sqapp-filter-options", className)}>{children}</div>
    </div>
  );
}
