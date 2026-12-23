"use client";

import { cn } from "@/lib/ui/cn";
import { FilterLink } from "./filter-scope";

const chipClass = (active?: boolean, className?: string) =>
  cn("sq-chip", active && "is-active", className);

export function Chip({
  active,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button type="button" aria-pressed={active} className={chipClass(active, className)} {...rest}>
      {children}
    </button>
  );
}

// The same look as a link (filters that live in the URL). The active one is the
// current page, not a pressed button.
export function ChipLink({
  href,
  active,
  className,
  children,
}: {
  href: string;
  active?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <FilterLink
      href={href}
      aria-current={active ? "page" : undefined}
      className={chipClass(active, className)}
    >
      {children}
    </FilterLink>
  );
}
