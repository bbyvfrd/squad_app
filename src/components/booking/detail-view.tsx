"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { IconLink } from "@/components/ui/icon-button";
import { Sheet } from "@/components/ui/sheet";
import { SkillTag } from "@/components/ui/skill-tag";
import { SportChip } from "@/components/ui/sport-chip";
import { Spots } from "@/components/ui/spots";
import { StatusBadge } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/toast";
import { BookingClientError, bookingClient } from "@/lib/booking/client";
import { formatDayLong, formatTimeRange } from "@/lib/booking/time";
import type { GameDetail, SkillLevel } from "@/lib/booking/types";
import { detailState } from "@/lib/booking/view";
import { cn } from "@/lib/ui/cn";
import { SPORT_UI } from "@/lib/ui/mappings";

const FALLBACK = "Something went wrong. Try again.";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const levelLabel = (l: SkillLevel) => l.charAt(0).toUpperCase() + l.slice(1);

// Port of GameDetail (design-handoff/core-loop/screens-detail.jsx). Task 12 builds
// the tracer states (request, pending, confirmed, orgActive) on the design's
// structure; Task 14 completes the rest. The hero band takes the sport hue from
// the canonical identity class (core-loop.css .v1-hero).
export function DetailView({ game }: { game: GameDetail }) {
  const router = useRouter();
  const [requesting, setRequesting] = useState(false);
  const [sending, setSending] = useState(false);
  const state = detailState(game);
  const sport = SPORT_UI[game.sport];
  const organizer = game.organizer.name;

  async function sendRequest() {
    setSending(true);
    try {
      await bookingClient.requestSpot(game.id);
      setRequesting(false);
      toast({ message: "Request sent", variant: "info" });
    } catch (err) {
      setRequesting(false);
      toast({
        message: err instanceof BookingClientError ? err.message : FALLBACK,
        variant: "error",
      });
    } finally {
      setSending(false);
      router.refresh();
    }
  }

  let action: React.ReactNode = null;
  if (state === "request") {
    action = <Button onClick={() => setRequesting(true)}>Request spot</Button>;
  } else if (state === "pending") {
    action = (
      <div className="v1-status">
        <StatusBadge kind="viewer" status="pending" />
        <span>
          Waiting for <b>{organizer}</b> to respond
        </span>
      </div>
    );
  } else if (state === "confirmed") {
    action = (
      <div className="v1-status">
        <StatusBadge kind="viewer" status="confirmed" />
        <span>
          <b>You&apos;re in.</b> See you there.
        </span>
      </div>
    );
  }

  return (
    <div className="v1-scroll is-flush">
      <div className={cn("v1-hero", sport.className)}>
        <div className="v1-hero-top">
          <IconLink href="/app/games" icon="arrow_back" label="Back" className="v1-back" />
          <div className="v1-badges">
            {game.viewer.role === "organizer" && <StatusBadge kind="viewer" status="hosting" />}
            <StatusBadge kind="game" status={game.status} />
          </div>
        </div>
        <div className="v1-hero-bottom">
          <span className="v1-hero-glyph">
            <Icon name={sport.icon} size={48} />
          </span>
          <span className="v1-hero-kicker">{sport.label}</span>
        </div>
      </div>

      <div className="v1-titleblock">
        <h1 className="v1-title">{game.title}</h1>
        {game.skillLevel && <SkillTag level={game.skillLevel} />}
      </div>

      <div className="v1-info">
        <div className="v1-infocard">
          <span className="v1-info-ic">
            <Icon name="event" size={24} />
          </span>
          <div className="v1-info-body">
            <div className="v1-info-title">{formatDayLong(game.startsAt)}</div>
            <div className="v1-info-sub">
              {formatTimeRange(game.startsAt, game.endsAt)}
              {game.endsAt ? "" : " · No end time"}
            </div>
          </div>
        </div>
        <div className="v1-infocard">
          <span className="v1-info-ic">
            <Icon name="location_on" size={24} />
          </span>
          <div className="v1-info-body">
            <div className={cn("v1-info-title", !game.locationText && "is-unset")}>
              {game.locationText || "Location not set"}
            </div>
          </div>
        </div>
      </div>

      {state === "orgActive" && <PendingRow gameId={game.id} count={game.pendingCount ?? 0} />}

      <div className="hm-sec">
        <h2 className="hm-sec-title">Who&apos;s going</h2>
      </div>
      <div className="v1-roster">
        <Spots taken={game.confirmedCount} capacity={game.capacity} />
      </div>

      {action && <div className="v1-action">{action}</div>}

      <Sheet
        open={requesting}
        onClose={() => setRequesting(false)}
        title="Request a spot"
        sub={`${organizer} approves requests. You'll see the answer here.`}
        foot={
          <Button onClick={sendRequest} disabled={sending}>
            <Icon name="send" size={20} />
            Send request
          </Button>
        }
      >
        <div className="v1-summary">
          <div className="v1-summary-top">
            <SportChip sport={game.sport} />
            <div className="v1-card-head">
              <div className="v1-card-title">{game.title}</div>
              <div className="v1-card-when">Hosted by {organizer}</div>
            </div>
          </div>
          <div className="v1-summary-lines">
            <span className="v1-summary-line">
              <Icon name="event" size={16} className="v1-summary-ic" />
              {formatDayLong(game.startsAt)} · <b>{formatTimeRange(game.startsAt, game.endsAt)}</b>
            </span>
            <span className="v1-summary-line">
              <Icon name="location_on" size={16} className="v1-summary-ic" />
              {game.locationText || "Location not set"}
            </span>
            <span className="v1-summary-line">
              <Icon name="signal_cellular_alt" size={16} className="v1-summary-ic" />
              Your level: <b>{game.viewerLevel ? levelLabel(game.viewerLevel) : "Not set"}</b>
            </span>
            <span className="v1-summary-line">
              <Icon name="groups" size={16} className="v1-summary-ic" />
              {plural(game.spotsLeft, "spot")} left
            </span>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

// The organizer's way into Manage requests (PendingRow in screens-detail.jsx).
// With nothing pending the row is static, as in the design's orgNone state.
function PendingRow({ gameId, count }: { gameId: string; count: number }) {
  const body = (
    <>
      <span className="v1-info-ic">
        <Icon name="inbox" size={24} />
      </span>
      <div className="v1-row-body">
        <div className="v1-row-title">
          Pending requests
          {count > 0 && <span className="v1-count">{count}</span>}
        </div>
        <div className="v1-row-sub">
          {count > 0
            ? `${plural(count, "player")} asked to play`
            : "No requests yet. Players who request a spot appear here."}
        </div>
      </div>
    </>
  );
  if (count === 0) return <div className="v1-row v1-reqrow is-static">{body}</div>;
  return (
    <Link href={`/app/games/${gameId}/requests`} className="v1-row v1-reqrow">
      {body}
      <span className="v1-row-go">
        <Icon name="chevron_right" size={24} />
      </span>
    </Link>
  );
}
