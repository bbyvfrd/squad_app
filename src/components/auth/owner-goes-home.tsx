"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";
import { homeFor } from "@/lib/auth/routing";
import { BootSplash } from "./boot-splash";
import { openInsteadOfSignUp } from "./leave-sign-up";

// Screens that a venue account has no use for. Not /forgot, which its Account page links to,
// nor /boot, which sends everyone home itself.
const NOT_FOR_OWNERS = ["/welcome", "/signup", "/signin", "/intent"];

// Whether an account became a venue's on this page. Then the phone's Back is about to lead here,
// and nothing shows before the answer.
let expected = false;
export const expectOwner = () => {
  expected = true;
};

// Around the sign-up screens: sends a signed-in venue account home. The phone's Back or an old
// link can still lead one here, to a choice of sports that it can't save. The screens are the
// same for everyone and made ahead of time, so this is asked here and not on the server.
export function OwnerGoesHome({ children }: { children: ReactNode }) {
  const applies = NOT_FOR_OWNERS.includes(usePathname());
  const [covered, setCovered] = useState(expected);

  useEffect(() => {
    if (!applies) return;
    let gone = false;
    authClient
      .session()
      .catch(() => null) // no answer: whoever it is can use the screen
      .then((user) => {
        if (gone) return;
        const owner = user?.accountType === "venue";
        expected = owner;
        setCovered(owner);
        if (owner) void openInsteadOfSignUp(homeFor("venue"));
      });
    return () => {
      gone = true;
    };
  }, [applies]);

  return covered && applies ? <BootSplash /> : children;
}
