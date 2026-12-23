"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { SportChip } from "@/components/ui/sport-chip";
import { toast } from "@/components/ui/toast";
import { bookingClient, bookingErrorMessage } from "@/lib/booking/client";
import { formatDayLong, formatTimeRange } from "@/lib/booking/time";
import { SKILL_LEVELS, type GameDetail, type SkillLevel } from "@/lib/booking/types";
import { cn } from "@/lib/ui/cn";
import { SKILL_LABEL, sportLabel } from "@/lib/ui/mappings";

// LEVEL_DESC in design-handoff/core-loop/v1-shared.jsx.
const LEVEL_DESC: Record<SkillLevel, string> = {
  beginner: "New to the sport, or just starting out.",
  intermediate: "Play now and then, know the basics.",
  amateur: "Play regularly, comfortable in a game.",
  advanced: "Strong, competitive level.",
  professional: "Semi-pro or pro experience.",
};

// Request a spot (LevelSheet and ConfirmRequestSheet in screens-detail.jsx). A player
// with no level for the sport is asked once, can skip, and is never blocked. Both
// steps share one Sheet: closing a dialog to open another would fire onClose.
export function RequestFlow({
  game,
  open,
  onClose,
}: {
  game: GameDetail;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [choice, setChoice] = useState<SkillLevel | null>(null);
  // set once the level step is answered; level null = skipped or not saved
  const [answered, setAnswered] = useState<{ level: SkillLevel | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const level = answered?.level ?? game.viewerLevel;
  const asking = !game.viewerLevel && !answered;
  const organizer = game.organizer.name;

  function close() {
    setChoice(null);
    setAnswered(null);
    onClose();
  }

  async function saveLevel() {
    if (!choice) return;
    setSaving(true);
    try {
      await bookingClient.setSportSkill(game.sport, choice);
      setAnswered({ level: choice });
    } catch (err) {
      toast({ message: bookingErrorMessage(err), variant: "error" });
      setAnswered({ level: null });
    } finally {
      setSaving(false);
      router.refresh();
    }
  }

  async function send() {
    setSending(true);
    try {
      await bookingClient.requestSpot(game.id);
      toast({ message: "Request sent", variant: "info" });
    } catch (err) {
      toast({ message: bookingErrorMessage(err), variant: "error" });
    } finally {
      setSending(false);
      close();
      router.refresh();
    }
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={asking ? `Set your ${sportLabel(game.sport).toLowerCase()} level` : "Request a spot"}
      sub={
        asking
          ? `It helps ${organizer} balance the game. It never blocks your request.`
          : `${organizer} approves requests. You'll see the answer here.`
      }
      foot={
        asking ? (
          <div className="v1-sheet-foot is-col">
            <Button disabled={!choice || saving} onClick={saveLevel}>
              Continue
            </Button>
            <button
              type="button"
              className="v1-skip"
              disabled={saving}
              onClick={() => setAnswered({ level: null })}
            >
              Skip for now
            </button>
          </div>
        ) : (
          <Button disabled={sending} onClick={send}>
            <Icon name="send" size={20} />
            Send request
          </Button>
        )
      }
    >
      {asking ? (
        <div className="gd-skill-list m-0" role="radiogroup" aria-label="Your level">
          {SKILL_LEVELS.map((l, i) => (
            <label key={l} className={cn("gd-skill-opt", choice === l && "is-sel")}>
              <input
                type="radio"
                name="level"
                className="sr-only"
                checked={choice === l}
                onChange={() => setChoice(l)}
              />
              <span className="gd-lvl" aria-hidden>
                {SKILL_LEVELS.map((bar, j) => (
                  <i key={bar} className={j <= i ? "on" : undefined} />
                ))}
              </span>
              <span className="gd-skill-meta">
                <span className="gd-skill-name">{SKILL_LABEL[l]}</span>
                <span className="gd-skill-desc">{LEVEL_DESC[l]}</span>
              </span>
              <span className="gd-radio" aria-hidden />
            </label>
          ))}
        </div>
      ) : (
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
              Your level: <b>{level ? SKILL_LABEL[level] : "Not set"}</b>
            </span>
            <span className="v1-summary-line">
              <Icon name="groups" size={16} className="v1-summary-ic" />
              {game.spotsLeft} {game.spotsLeft === 1 ? "spot" : "spots"} left
            </span>
          </div>
        </div>
      )}
    </Sheet>
  );
}
