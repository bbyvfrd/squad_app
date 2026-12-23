"use client";

import Link from "next/link";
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

type Scope = {
  target: string | null; // the address asked for, until its list has arrived
  updating: boolean;
  go: Go;
};
// `inPlace` takes the place of the address it leaves, and keeps the scroll.
type Go = (href: string, inPlace?: boolean) => void;
const ScopeContext = createContext<Scope | null>(null);

function follow(router: ReturnType<typeof useRouter>, href: string, inPlace?: boolean) {
  if (inPlace) router.replace(href, { scroll: false });
  else router.push(href);
}

// Goes around a list and the filters that live in its address. A filter keeps the same
// page, so the page's placeholder never shows: the filter answers at once instead, and the
// old list is marked as updating.
export function FilterScope({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [updating, start] = useTransition();
  const [target, setTarget] = useOptimistic<string | null>(null);
  const go: Go = (href, inPlace) =>
    start(() => {
      setTarget(href);
      follow(router, href, inPlace);
    });
  return <ScopeContext value={{ target, updating, go }}>{children}</ScopeContext>;
}

// Goes to another address of the list. Outside a FilterScope nothing is marked as updating.
export function useFilterGo(): Go {
  const router = useRouter();
  const scope = use(ScopeContext);
  return scope?.go ?? ((href, inPlace) => follow(router, href, inPlace));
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

// A link that changes a filter. Outside a FilterScope it is a plain link.
export function FilterLink({
  href,
  inPlace,
  ...rest
}: Omit<ComponentProps<typeof Link>, "href"> & { href: string; inPlace?: boolean }) {
  const scope = use(ScopeContext);
  return (
    <Link
      href={href}
      replace={inPlace}
      scroll={inPlace ? false : undefined}
      onNavigate={
        scope
          ? (e) => {
              e.preventDefault();
              scope.go(href, inPlace);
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
