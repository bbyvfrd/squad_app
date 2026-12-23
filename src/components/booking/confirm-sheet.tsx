"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

export type ConfirmKind = "cancelRequest" | "leave" | "remove" | "cancelGame";

type Copy = {
  title: (subject: string) => string;
  sub: (subject: string) => string;
  keep: string;
  go: string;
};

// CONFIRM in design-handoff/core-loop/v1-shared.jsx. `subject` is the organizer for
// cancelRequest and the removed player for remove.
const COPY: Record<ConfirmKind, Copy> = {
  cancelRequest: {
    title: () => "Cancel your request?",
    sub: (name) => `${name} will no longer see it. You can request again later.`,
    keep: "Keep request",
    go: "Cancel request",
  },
  leave: {
    title: () => "Leave this game?",
    sub: () => "Your spot opens up for someone else. You can request again later.",
    keep: "Stay in",
    go: "Leave game",
  },
  remove: {
    title: (name) => `Remove ${name} from this game?`,
    sub: (name) => `${name} loses the spot and cannot request again.`,
    keep: "Keep",
    go: "Remove player",
  },
  cancelGame: {
    title: () => "Cancel this game?",
    sub: () => "Everyone sees it as cancelled. This cannot be undone.",
    keep: "Keep game",
    go: "Cancel game",
  },
};

// The destructive confirm. The caller does the write in onConfirm and closes the
// sheet; both buttons are held until it settles, so a double tap sends once.
export function ConfirmSheet({
  kind,
  open,
  onClose,
  onConfirm,
  subject = "",
}: {
  kind: ConfirmKind;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  subject?: string;
}) {
  const [busy, setBusy] = useState(false);
  const copy = COPY[kind];

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={copy.title(subject)}
      sub={copy.sub(subject)}
      foot={
        <div className="v1-sheet-foot is-row">
          <Button variant="outline" disabled={busy} onClick={onClose}>
            {copy.keep}
          </Button>
          <Button variant="danger" disabled={busy} onClick={confirm}>
            {/* the label stays for the name: beside the spinner it overflows at phone width */}
            {busy && <span className="v1-spin" aria-hidden />}
            <span className={busy ? "sr-only" : undefined}>{copy.go}</span>
          </Button>
        </div>
      }
    >
      {null}
    </Sheet>
  );
}
