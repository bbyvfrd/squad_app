"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { attemptWrite, bookingClient } from "@/lib/booking/client";
import { formatWhen } from "@/lib/booking/time";
import type { GameDetail } from "@/lib/booking/types";
import { hasUnseenChange, placeLine } from "@/lib/booking/view";

// The organizer moved the game. Its page already shows the new time and place, so this says
// what they were, to everyone who has a spot or waits for one, until they press Got it.
export function GameChangeNotice({
  game,
  now,
  disabled,
  refresh,
}: {
  game: GameDetail;
  now: string;
  disabled: boolean;
  refresh: () => void;
}) {
  const titleId = useId();
  const [sending, setSending] = useState(false);
  const { change, participationId, status } = game.viewer;
  if (!change || !participationId || !hasUnseenChange(game)) return null;
  const { at } = change;
  const time = change.startsAt !== game.startsAt || change.endsAt !== game.endsAt;
  const place = change.place !== placeLine(game);
  const what = time && place ? "time and place" : place ? "place" : "time";

  async function seen(id: string) {
    setSending(true);
    const result = await attemptWrite(() => bookingClient.seeChange(id, at));
    setSending(false);
    if (result.error) toast({ message: result.error, variant: "error" });
    if (result.refresh) refresh();
  }

  return (
    <section aria-labelledby={titleId} className="v1-change">
      <span className="v1-change-ic">
        <Icon name="info" size={20} />
      </span>
      <div className="v1-change-body">
        <h2 id={titleId} className="v1-change-title">
          The {what} changed
        </h2>
        {time && <p>It was {formatWhen(change.startsAt, change.endsAt, now)}.</p>}
        {place && <p>{change.place ? `It was at ${change.place}.` : "No place was set before."}</p>}
        <p>
          {status === "approved"
            ? "You still have your spot. If you can't make it, leave the game so someone else can play."
            : game.status === "full"
              ? "You're still on the waitlist. Leave it if this doesn't suit you."
              : "Your request still stands. Cancel it if this doesn't suit you."}
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled || sending}
        onClick={() => seen(participationId)}
      >
        Got it
      </Button>
    </section>
  );
}
