"use client";

import { useState } from "react";
import { AccountSheet } from "@/components/booking/account-sheet";
import { IconButton } from "@/components/ui/icon-button";

// The head of Dashboard (design/screens/venues/screens-venues-v1.jsx, board 62): the
// business name and the Account button.
export function OwnerHeader({ businessName, email }: { businessName: string; email: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="v1-head">
      <div>
        <h1>Your venues</h1>
        <p className="hm-sub">{businessName}</p>
      </div>
      <IconButton
        icon="person"
        label="Account"
        className="vv-account"
        onClick={() => setOpen(true)}
      />
      <AccountSheet open={open} onClose={() => setOpen(false)} name={businessName} email={email} />
    </div>
  );
}
