"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/ui/cn";
import { Tabbar, type TabItem } from "@/components/ui/tabbar";
import { Toaster } from "@/components/ui/toast";

// The tab shell (design/screens/core-loop/v1-shared.jsx AppFrame, and Frame in
// design/screens/venues). Only the tab roots show the tab bar; pushed screens (detail,
// create, manage) navigate back through their own top bar.
const TABS: TabItem[] = [
  { href: "/app", icon: "home", label: "Home" },
  { href: "/app/games", icon: "sports_soccer", label: "Games" },
  { href: "/app/venues", icon: "stadium", label: "Venues" },
  { href: "/app/profile", icon: "person", label: "Profile" },
];

export function ClientChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const tabRoot = TABS.some((t) => t.href === pathname);
  return (
    <>
      {children}
      {tabRoot && (
        <div className="sticky bottom-0 z-30">
          <Tabbar items={TABS} />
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
