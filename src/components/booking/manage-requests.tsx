"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { SkillTag } from "@/components/ui/skill-tag";
import { toast } from "@/components/ui/toast";
import { BookingClientError, bookingClient } from "@/lib/booking/client";
import { formatDayShort, formatTime } from "@/lib/booking/time";
import type { GameDetail, RequestRow } from "@/lib/booking/types";
import { PageTopbar } from "./page-topbar";

const FALLBACK = "Something went wrong. Try again.";

const DONE = {
  approve: { message: "Player approved", variant: "success" },
  decline: { message: "Request declined", variant: "warning" },
} as const;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

// Port of ManageRequests (design-handoff/core-loop/screens-manage.jsx). Task 12
// builds the pending rows with Approve and Decline; Task 15 completes the screen.
export function ManageRequests({ game, requests }: { game: GameDetail; requests: RequestRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const pending = requests.filter((r) => r.status === "requested");

  async function act(id: string, action: keyof typeof DONE) {
    setBusy(true);
    try {
      await bookingClient.act(id, action);
      toast(DONE[action]);
    } catch (err) {
      toast({
        message: err instanceof BookingClientError ? err.message : FALLBACK,
        variant: "error",
      });
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <div className="v1-scroll">
      <PageTopbar title="Manage requests" backHref={`/app/games/${game.id}`} />
      <p className="v1-topbar-sub">
        {game.title} · {formatDayShort(game.startsAt)} · {formatTime(game.startsAt)}
      </p>

      <div className="hm-sec">
        <h2 className="hm-sec-title">Pending requests ({pending.length})</h2>
      </div>
      <div className="v1-rows">
        {pending.map((r) => (
          <div key={r.id} className="v1-req">
            <div className="v1-req-head">
              <span className="v1-req-av" aria-hidden>
                {initials(r.player.name)}
              </span>
              <div className="v1-req-body">
                <div className="v1-req-name">{r.player.name}</div>
                <div className="v1-req-sub">
                  {r.level ? <SkillTag level={r.level} /> : <span>No level set</span>}
                </div>
              </div>
            </div>
            <div className="v1-req-actions">
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => act(r.id, "approve")}
              >
                <Icon name="check" size={20} />
                Approve
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => act(r.id, "decline")}
              >
                Decline
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
