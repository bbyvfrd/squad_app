"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Alert } from "@/components/ui/alert";
import { Icon } from "@/components/ui/icon";
import { ThemeChoice, useHydrated } from "@/components/ui/theme-toggle";
import { authClient } from "@/lib/auth/client";
import { turnOff } from "@/lib/notifications/device";

// The theme choice and sign out, as rows: on a player's Profile and in the owner's Account
// sheet. Sign out clears the session cookie via /api/v1/auth/signout, then replaces to
// /welcome so back-nav can't return to an authed screen. If that fails the session is
// still open, so the screen stays and says so.
export function AccountSettings() {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const dark = useHydrated() && resolvedTheme === "dark"; // the server doesn't know the theme
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setBusy(true);
    setFailed(false);
    try {
      await authClient.signOut();
    } catch {
      setFailed(true);
      setBusy(false);
      return;
    }
    await turnOff().catch(() => {}); // this phone's notifications end with the session
    router.replace("/welcome");
    router.refresh(); // drops the signed-in screens Back would otherwise show from memory
  }

  return (
    <>
      <div className="v1-opt">
        <span className="v1-opt-ic">
          <Icon name={dark ? "dark_mode" : "light_mode"} size={20} />
        </span>
        <span className="v1-opt-title">Theme</span>
        <ThemeChoice />
      </div>
      {failed && (
        <Alert variant="error" title="You're still signed in">
          Check your connection, then try again.
        </Alert>
      )}
      <button type="button" className="v1-opt is-danger" disabled={busy} onClick={signOut}>
        <span className="v1-opt-ic">
          <Icon name="logout" size={20} />
        </span>
        <span className="v1-opt-title">Sign out</span>
      </button>
    </>
  );
}
