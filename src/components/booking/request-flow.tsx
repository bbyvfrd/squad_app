"use client";

import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { SportChip } from "@/components/ui/sport-chip";
import { toast } from "@/components/ui/toast";
import { attemptWrite, bookingClient } from "@/lib/booking/client";
import { formatDayLong, formatTimeRange } from "@/lib/booking/time";
import { SKILL_LEVELS, type GameDetail, type SkillLevel } from "@/lib/booking/types";
import { placeLine } from "@/lib/booking/view";
import { cn } from "@/lib/ui/cn";
import { SKILL_LABEL, sportInSentence } from "@/lib/ui/mappings";

// LEVEL_DESC in design/screens/core-loop/v1-shared.jsx.
const LEVEL_DESC: Record<SkillLevel, string> = {
  beginner: "New to the sport, or just starting out.",
  intermediate: "Play now and then, know the basics.",
  amateur: "Play regularly, comfortable in a game.",
  advanced: "Strong, competitive level.",
  professional: "Semi-pro or pro experience.",
};

// How long Send request stays inert after the level step. It lands where "Skip for
// now" was (and near Continue), so the second tap of a double tap would otherwise send
// a request the player has not read. A double tap is defined by time, so this is a
// timer: moving the button cannot cover both, and a click's own count is not reliable
// once the button under the finger has changed.
const DOUBLE_TAP_MS = 500;

// Request a spot (LevelSheet and ConfirmRequestSheet in screens-detail.jsx). A player
// with no level for the sport is asked once, can skip, and is never blocked. Both
// steps share one Sheet: closing a dialog to open another would fire onClose.
export function RequestFlow({
  game,
  now,
  open,
  onClose,
  refresh,
}: {
  game: GameDetail;
  now: string;
  open: boolean;
  onClose: () => void;
  refresh: () => void;
}) {
  const [choice, setChoice] = useState<SkillLevel | null>(null);
  // set once the level step is answered; level null = skipped or not saved
  const [answered, setAnswered] = useState<{ level: SkillLevel | null } | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [armed, setArmed] = useState(false);
  const attempt = useRef(0); // moves on each close, so a late save can tell
  const summary = useRef<HTMLDivElement>(null);
  const level = answered?.level ?? game.viewerLevel;
  const asking = !game.viewerLevel && !answered;
  // Send is live at once for a player who never saw the level step.
  const held = answered !== null && !armed;
  const organizer = game.organizer.name;

  // The button that had focus is gone with the level step.
  useEffect(() => {
    if (!answered) return;
    summary.current?.focus();
    const timer = setTimeout(() => setArmed(true), DOUBLE_TAP_MS);
    return () => clearTimeout(timer);
  }, [answered]);

  function close() {
    attempt.current += 1;
    setChoice(null);
    setAnswered(null);
    setNotSaved(false);
    setArmed(false);
    onClose();
  }

  async function saveLevel() {
    if (!choice) return;
    const started = attempt.current;
    setSaving(true);
    const result = await attemptWrite(() => bookingClient.setSportSkill(game.sport, choice));
    setSaving(false);
    if (result.refresh) refresh();
    if (attempt.current !== started) return; // closed meanwhile: the next open is clean
    setNotSaved(!!result.error);
    setAnswered({ level: result.error ? null : choice });
  }

  async function send() {
    if (held) return;
    setSending(true);
    const result = await attemptWrite(() => bookingClient.requestSpot(game.id));
    toast(
      result.error
        ? { message: result.error, variant: "error" }
        : { message: "Request sent", variant: "info" },
    );
    setSending(false);
    close();
    if (result.refresh) refresh();
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={asking ? `Set your ${sportInSentence(game.sport)} level` : "Request a spot"}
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
          // aria-disabled, so holding it does not flash the disabled look
          <Button disabled={sending} aria-disabled={held || undefined} onClick={send}>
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
        <div
          ref={summary}
          tabIndex={-1}
          role="group"
          aria-label="Request summary"
          className="grid gap-s3"
        >
          {notSaved && (
            <Alert variant="error" title="Your level was not saved.">
              You can still send your request.
            </Alert>
          )}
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
                {formatDayLong(game.startsAt, now)} ·{" "}
                <b>{formatTimeRange(game.startsAt, game.endsAt)}</b>
              </span>
              <span className="v1-summary-line">
                <Icon name="location_on" size={16} className="v1-summary-ic" />
                {placeLine(game) || "Location not set"}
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
        </div>
      )}
    </Sheet>
  );
}
