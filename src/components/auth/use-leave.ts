"use client";

import { useEffect, useState } from "react";

// Opens the signed-in side as a new page, not through the router. The router keeps what it
// fetched ahead, and after a sign-out that is /app's answer to a stranger: "go to /signin".
// router.push would follow it, back to an empty form, though the person is signed in.
export const newPage = {
  open: (href: string) => window.location.assign(href),
  // Back doesn't return to this one
  openInstead: (href: string) => window.location.replace(href),
};

// Goes on after signing in. `leaving` stays true until the next page shows, which can take a
// few seconds: a button that looked ready again meanwhile would be tapped again.
export function useLeave(
  open = newPage.openInstead,
): [leaving: boolean, leave: (href: string) => void] {
  const [leaving, setLeaving] = useState(false);

  // A browser can bring this page back as it was left.
  useEffect(() => {
    const shown = (e: PageTransitionEvent) => {
      if (e.persisted) setLeaving(false);
    };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, []);

  return [
    leaving,
    (href) => {
      setLeaving(true);
      open(href);
    },
  ];
}
