"use client";

import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { invitePath, inviteText } from "@/lib/booking/invite";
import type { GameSummary } from "@/lib/booking/types";

// The phone's own share sheet with the message and the link, or a copy of both where there
// is none (most desktop browsers).
async function share(game: GameSummary, now: string): Promise<void> {
  const text = inviteText(game, now);
  const url = window.location.origin + invitePath(game.id);
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text, url });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return; // closed the sheet
      // it can't share here after all: copy instead
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast({ message: "Invite copied. Paste it in a chat.", variant: "success" });
  } catch {
    toast({ message: "The invite could not be copied", variant: "error" });
  }
}

type Props = { game: GameSummary; now: string };

export function ShareButton({ game, now }: Props) {
  return (
    <IconButton
      icon="share"
      label="Share game"
      className="v1-back"
      onClick={() => share(game, now)}
    />
  );
}

// The organizer's way to fill the game.
export function InviteRow({ game, now }: Props) {
  return (
    <button type="button" className="v1-row v1-reqrow" onClick={() => share(game, now)}>
      <span className="v1-info-ic">
        <Icon name="share" size={24} />
      </span>
      <span className="v1-row-body">
        <span className="v1-row-title">Invite players</span>
        <span className="v1-row-sub block">Send a link to this game.</span>
      </span>
    </button>
  );
}
