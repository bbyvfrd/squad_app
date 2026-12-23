"use client";

import { useState } from "react";
import { IconButton } from "@/components/ui/icon-button";
import { AccountSheet } from "./account-sheet";

// Port of Header (design-handoff/core-loop/screens-home.jsx): the greeting, today in
// Baku and the Account button.
export function HomeHeader({ name, email, today }: { name: string; email: string; today: string }) {
  const [open, setOpen] = useState(false);
  const firstName = name.trim().split(/\s+/)[0];
  return (
    <div className="v1-head">
      <div>
        <h1>{firstName ? `Hi, ${firstName}` : "Hi"}</h1>
        <p className="hm-sub">{today}</p>
      </div>
      <IconButton icon="person" label="Account" onClick={() => setOpen(true)} />
      <AccountSheet open={open} onClose={() => setOpen(false)} name={name} email={email} />
    </div>
  );
}
