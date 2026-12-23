"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  use,
  useMemo,
  useOptimistic,
  useTransition,
  type ComponentProps,
} from "react";
import { cn } from "@/lib/ui/cn";
import { Link } from "./link";

type Scope = {
  target: string | null; // the address asked for, until its list has arrived
  updating: boolean;
  go: (href: string) => void;
};
const ScopeContext = createContext<Scope | null>(null);

// Goes around a list and the filters that live in its address. A filter keeps the same
// page, so the page's placeholder never shows: the filter answers at once instead, and the
// old list is marked as updating.
export function FilterScope({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [updating, start] = useTransition();
  const [target, setTarget] = useOptimistic<string | null>(null);
  const go = (href: string) =>
    start(() => {
      setTarget(href);
      router.push(href);
    });
  return <ScopeContext value={{ target, updating, go }}>{children}</ScopeContext>;
}

// The query the filters should show: the one asked for, or else the address's. A second
// filter tapped before the first list arrives builds on the first.
export function useFilterParams(): URLSearchParams {
  const target = use(ScopeContext)?.target;
  const params = useSearchParams();
  return useMemo(
    () => new URLSearchParams(target == null ? params : target.split("?")[1]),
    [target, params],
  );
}

// Changes the filters from code. Outside a FilterScope it just goes there.
export function useFilterGo(): (href: string) => void {
  const scope = use(ScopeContext);
  const router = useRouter();
  return scope?.go ?? ((href) => router.push(href));
}

// A link that changes a filter. Outside a FilterScope it is a plain link.
export function FilterLink({
  href,
  ...rest
}: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const scope = use(ScopeContext);
  return (
    <Link
      href={href}
      onNavigate={
        scope
          ? (e) => {
              e.preventDefault();
              scope.go(href);
            }
          : undefined
      }
      {...rest}
    />
  );
}

export function FilteredList({ children }: { children: React.ReactNode }) {
  const updating = use(ScopeContext)?.updating ?? false;
  return (
    <div aria-busy={updating} className={cn("sqapp-filtered", updating && "is-updating")}>
      {children}
    </div>
  );
}
