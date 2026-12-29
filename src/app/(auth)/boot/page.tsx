"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BootSplash } from "@/components/auth/boot-splash";
import { authClient } from "@/lib/auth/client";
import { homeFor } from "@/lib/auth/routing";

// Boot / splash (artboard 01, drawn by BootSplash). The phone-frame wrapper is dropped — the
// `(auth)` layout owns the mobile column and the warm-linen surface. The single cold-start
// decision: probe the session and replace() to the account's own home (authed) or /welcome
// (anon). On any probe failure we fall to /welcome — boot must never strand the user on the
// splash.
export default function BootPage() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    authClient
      .session()
      .then((user) => {
        if (cancelled) return;
        router.replace(user ? homeFor(user.accountType) : "/welcome");
      })
      .catch(() => {
        if (!cancelled) router.replace("/welcome");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  return <BootSplash />;
}
