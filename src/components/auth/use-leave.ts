"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

// Goes on to the next page. `leaving` stays true until that page shows, which can take a few
// seconds: a button that looked ready again meanwhile would be tapped again, and the second
// tap on "Save password" sends a code that is used up.
export function useLeave(): [leaving: boolean, leave: (href: string) => void] {
  const router = useRouter();
  const [leaving, start] = useTransition();
  return [leaving, (href) => start(() => router.push(href))];
}
