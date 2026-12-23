"use client";

import { Link } from "./link";
import { cn } from "@/lib/ui/cn";

type Option<T extends string> = { value: T; label: string };

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  function onKeyDown(e: React.KeyboardEvent, idx: number) {
    const delta =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!delta) return;
    e.preventDefault();
    const next = options[(idx + delta + options.length) % options.length];
    onChange(next.value);
  }
  return (
    <div role="radiogroup" aria-label={label} className={cn("sq-segment", className)}>
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className={cn(o.value === value && "is-active")}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// The same look as links, for a choice that lives in the URL (the ChipLink precedent):
// the chosen one is the current page, not a checked radio. Bridge rules in globals.css.
export function SegmentLinks<T extends string>({
  options,
  value,
  label,
}: {
  options: (Option<T> & { href: string })[];
  value: T;
  label: string;
}) {
  return (
    <nav aria-label={label} className="sq-segment is-links">
      {options.map((o) => (
        <Link
          key={o.value}
          href={o.href}
          aria-current={o.value === value ? "page" : undefined}
          className={cn(o.value === value && "is-active")}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
