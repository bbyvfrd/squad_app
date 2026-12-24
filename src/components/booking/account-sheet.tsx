"use client";

import { Sheet } from "@/components/ui/sheet";
import { AccountSettings } from "./account-settings";

// Port of AccountSheet (design/screens/core-loop/screens-home.jsx), for venue owners: a
// player has the same settings on Profile. The sheet's body only renders while open, so a
// failed sign out is forgotten when it closes.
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
  return (
    <Sheet open={open} onClose={onClose} title="Account" sub={`${name} · ${email}`}>
      <AccountSettings side="/venue" />
    </Sheet>
  );
}
