"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { ThemeChoice } from "@/components/ui/theme-toggle";
import { authClient } from "@/lib/auth/client";

// Port of AccountSheet (design-handoff/core-loop/screens-home.jsx): the theme choice
// and sign out. Sign out mirrors src/components/auth/sign-out-button.tsx: clear the
// session cookie via /api/v1/auth/signout, then replace to /welcome so back-nav
// can't return to an authed screen. The sheet body only renders while open, so
// resolvedTheme is already hydrated when the row icon reads it.
export function AccountSheet({
  open,
  onClose,
  name,
  email,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  email: string;
}) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await authClient.signOut();
    } finally {
      router.replace("/welcome");
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Account" sub={`${name} · ${email}`}>
      <div className="v1-opt">
        <span className="v1-opt-ic">
          <Icon name={resolvedTheme === "dark" ? "dark_mode" : "light_mode"} size={20} />
        </span>
        <span className="v1-opt-title">Theme</span>
        <ThemeChoice />
      </div>
      <button type="button" className="v1-opt is-danger" disabled={busy} onClick={signOut}>
        <span className="v1-opt-ic">
          <Icon name="logout" size={20} />
        </span>
        <span className="v1-opt-title">Sign out</span>
      </button>
    </Sheet>
  );
}
