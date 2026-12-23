"use client";

import { usePathname } from "next/navigation";
import { Suspense, use } from "react";
import { cn } from "@/lib/ui/cn";
import { Tabbar, type TabItem } from "@/components/ui/tabbar";
import { Toaster } from "@/components/ui/toast";

// The tab shell (design/screens/core-loop/v1-shared.jsx AppFrame, and Frame in
// design/screens/venues). Only the tab roots show the tab bar; pushed screens (detail,
// create, manage) navigate back through their own top bar.
const TABS: TabItem[] = [
  { href: "/app", icon: "home", label: "Home" },
  { href: "/app/games", icon: "sports_soccer", label: "Games" },
];
const VENUES: TabItem = { href: "/app/venues", icon: "stadium", label: "Venues" };
const PROFILE: TabItem = { href: "/app/profile", icon: "person", label: "Profile" };

export function ClientChrome({
  showVenues,
  children,
}: {
  showVenues: Promise<boolean>; // there is a venue to see
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // The list keeps the bar even without its own tab: it has no Back button.
  const tabRoot = [...TABS, VENUES, PROFILE].some((t) => t.href === pathname);
  return (
    <>
      {children}
      {tabRoot && (
        <div className="sticky bottom-0 z-30">
          {/* until it is known, the Venues tab only holds its place, so the others stay put */}
          <Suspense fallback={<Tabbar items={[...TABS, { ...VENUES, unsure: true }, PROFILE]} />}>
            <Tabs showVenues={showVenues} />
          </Suspense>
        </div>
      )}
      {/* Toasts float over the column bottom, above the tab bar when it shows. */}
      <div
        className={cn(
          "pointer-events-none fixed inset-x-0 z-[70] mx-auto max-w-md",
          tabRoot ? "bottom-s8" : "bottom-0",
        )}
      >
        <Toaster />
      </div>
    </>
  );
}

function Tabs({ showVenues }: { showVenues: Promise<boolean> }) {
  return <Tabbar items={[...TABS, ...(use(showVenues) ? [VENUES] : []), PROFILE]} />;
}
