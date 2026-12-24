"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

export type ConfirmKind =
  | "cancelRequest"
  | "leaveWaitlist"
  | "leave"
  | "remove"
  | "cancelGame"
  | "removeVenue"
  | "removeMessage";

type Copy = {
  title: (subject: string) => string;
  sub: (subject: string) => string;
  keep: string;
  go: string;
};

// CONFIRM in design/screens/core-loop/v1-shared.jsx. `subject` is the organizer for
// cancelRequest and leaveWaitlist, the removed player for remove and the venue for removeVenue.
const COPY: Record<ConfirmKind, Copy> = {
  cancelRequest: {
    title: () => "Cancel your request?",
    sub: (name) => `${name} will no longer see it. You can request again later.`,
    keep: "Keep request",
    go: "Cancel request",
  },
  leaveWaitlist: {
    title: () => "Leave the waitlist?",
    sub: (name) => `${name} will no longer see your request. If you join again, you start last.`,
    keep: "Stay on it",
    go: "Leave waitlist",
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
  // design/screens/venues/screens-venues-v1.jsx, board 65
  removeVenue: {
    title: (name) => `Remove ${name}?`,
    sub: () =>
      "Players can't find it any more. Games already planned here keep its name and address. This cannot be undone.",
    keep: "Keep venue",
    go: "Remove venue",
  },
  removeMessage: {
    title: () => "Remove this message?",
    sub: () => "Nobody in the chat can read it any more. This cannot be undone.",
    keep: "Keep message",
    go: "Remove message",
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
