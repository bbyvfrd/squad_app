"use client";

import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { SportChip } from "@/components/ui/sport-chip";
import { toast } from "@/components/ui/toast";
import { firstName } from "@/lib/account/types";
import { attemptWrite, bookingClient } from "@/lib/booking/client";
import { formatDayLong, formatTimeRange } from "@/lib/booking/time";
import { REQUEST_NOTE_MAX, type GameDetail, type SkillLevel } from "@/lib/booking/types";
import { placeLine } from "@/lib/booking/view";
import { SKILL_LABEL, sportInSentence } from "@/lib/ui/mappings";
import { LevelChoice } from "./level-choice";
import { V1Box, V1Field } from "./v1-field";

// How long Send request stays inert after the level step. It lands where "Skip for
// now" was (and near Continue), so the second tap of a double tap would otherwise send
// a request the player has not read. A double tap is defined by time, so this is a
// timer: moving the button cannot cover both, and a click's own count is not reliable
// once the button under the finger has changed.
const DOUBLE_TAP_MS = 500;

// Request a spot (LevelSheet and ConfirmRequestSheet in screens-detail.jsx). A player
// with no level for the sport is asked once, can skip, and is never blocked. Both
// steps share one Sheet: closing a dialog to open another would fire onClose. The note is
// the second step of JoinSheet on the older game detail board.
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
  // Outlives a close: a failed send closes the sheet, and must not lose what was typed.
  const [note, setNote] = useState("");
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
  const waitlist = game.waitlist; // the game is full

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
    let sent = "Request sent";
    const result = await attemptWrite(async () => {
      // the answer decides, because the game can fill up or free a spot while this is open
      const { waitlistPosition } = await bookingClient.requestSpot(game.id, note);
      if (waitlistPosition !== null) sent = "You're on the waitlist";
    });
    toast(
      result.error
        ? { message: result.error, variant: "error" }
        : { message: sent, variant: "info" },
    );
    setSending(false);
    if (!result.error) setNote("");
    close();
    if (result.refresh) refresh();
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={
        asking
          ? `Set your ${sportInSentence(game.sport)} level`
          : waitlist
            ? "Join the waitlist"
            : "Request a spot"
      }
      sub={
        asking
          ? `It helps ${organizer} balance the game. It never blocks your request.`
          : waitlist
            ? `When a spot opens, ${organizer} decides who gets it. You'll see the answer here.`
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
            {waitlist ? "Join waitlist" : "Send request"}
          </Button>
        )
      }
    >
      {asking ? (
        <LevelChoice value={choice} onChange={setChoice} />
      ) : (
        <div className="grid gap-s4">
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
                  {waitlist
                    ? `Full · ${waitlist.count || "Nobody"} on the waitlist`
                    : `${game.spotsLeft} ${game.spotsLeft === 1 ? "spot" : "spots"} left`}
                </span>
              </div>
            </div>
          </div>
          <V1Field
            name="request-note"
            label={`Note for ${firstName(organizer)}`}
            count={`${note.length} / ${REQUEST_NOTE_MAX}`}
          >
            {(control) => (
              <V1Box area>
                <textarea
                  {...control}
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Your position, or when you can arrive"
                  maxLength={REQUEST_NOTE_MAX}
                  disabled={sending}
                />
              </V1Box>
            )}
          </V1Field>
        </div>
      )}
    </Sheet>
  );
}
