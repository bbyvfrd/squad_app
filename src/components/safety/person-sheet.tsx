"use client";

import { useEffect, useRef, useState } from "react";
import { V1Box, V1Field } from "@/components/booking/v1-field";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Radio } from "@/components/ui/choice";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { attemptWrite } from "@/lib/api/client";
import type { Person } from "@/lib/booking/types";
import { safetyClient } from "@/lib/safety/client";
import { reportSchema } from "@/lib/safety/schemas";
import { DETAILS_MAX, REASON_LABELS, REPORT_REASONS, type ReportReason } from "@/lib/safety/types";
import type { IconName } from "@/lib/ui/icon-names";

type Step = "menu" | "report" | "block";

// What a player can do about another one: report them, or block them. `about` says where
// they met, and goes into the report. With `start` it opens on one of the two at once.
// `children` are more MenuRows for the menu.
export function PersonSheet({
  person,
  about,
  start = "menu",
  open,
  onClose,
  onBlocked,
  children,
}: {
  person: Person;
  about?: { gameId?: string; messageId?: string };
  start?: Step;
  open: boolean;
  onClose: () => void;
  onBlocked?: () => void; // after a block, when what is on screen may be out of date
  children?: React.ReactNode;
}) {
  const [step, setStep] = useState<Step>(start);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const isOpen = useRef(open); // now, for a write that ends later
  useEffect(() => {
    isOpen.current = open;
  }, [open]);

  // Each step takes the button that had the focus with it.
  const from = useRef(step);
  useEffect(() => {
    if (from.current !== step && open) top.current?.focus();
    from.current = step;
  }, [step, open]);

  function close() {
    setStep(start);
    setReason(null);
    setDetails("");
    setError(null);
    onClose();
  }

  async function run(write: () => Promise<void>, done: string) {
    if (busy) return false;
    setBusy(true);
    setError(null);
    const result = await attemptWrite(write);
    setBusy(false);
    if (result.error) {
      if (isOpen.current) setError(result.error);
      else toast({ message: result.error, variant: "error" });
      return false;
    }
    toast({ message: done, variant: "success" });
    close();
    return true;
  }

  const report = () => {
    const body = { playerId: person.id, ...about, reason: reason!, details };
    void run(() => safetyClient.report(body), "Report sent");
  };
  const block = async () => {
    if (await run(() => safetyClient.block(person.id), `${person.name} is blocked`)) onBlocked?.();
  };

  const failed = error && (
    <Alert variant="error" title={step === "report" ? "Report not sent" : "Not blocked"}>
      {error}
    </Alert>
  );

  if (step === "report") {
    const ready = reportSchema.safeParse({ playerId: person.id, reason, details }).success;
    return (
      <Sheet
        open={open}
        onClose={close}
        title={`Report ${person.name}`}
        sub={`Only SQUAD sees this${about?.messageId ? ", with the message" : ""}. ${person.name} is not told.`}
        foot={
          <Button disabled={busy || !ready} onClick={report}>
            {busy && <span className="v1-spin" aria-hidden />}
            {busy ? "Sending" : "Send report"}
          </Button>
        }
      >
        <div ref={top} tabIndex={-1} className="sf-step">
          {failed}
          <fieldset disabled={busy} className="sf-reasons">
            <legend className="v1-label">What happened?</legend>
            {REPORT_REASONS.map((key) => (
              <Radio
                key={key}
                name="reason"
                label={REASON_LABELS[key]}
                checked={reason === key}
                onChange={() => setReason(key)}
              />
            ))}
          </fieldset>
          <V1Field
            name="details"
            label="Details"
            required={reason === "other"}
            count={`${details.length} / ${DETAILS_MAX}`}
          >
            {(aria) => (
              <V1Box area>
                <textarea
                  {...aria}
                  name="details"
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="What was said or done, and when"
                  maxLength={DETAILS_MAX}
                  disabled={busy}
                  required={reason === "other"}
                />
              </V1Box>
            )}
          </V1Field>
        </div>
      </Sheet>
    );
  }

  if (step === "block") {
    return (
      <Sheet
        open={open}
        onClose={close}
        title={`Block ${person.name}?`}
        sub={`${person.name} is not told. You can undo it on your account page.`}
        foot={
          <div className="v1-sheet-foot is-row">
            <Button variant="outline" disabled={busy} onClick={close}>
              Not now
            </Button>
            <Button variant="danger" disabled={busy} onClick={block}>
              {busy && <span className="v1-spin" aria-hidden />}
              {busy ? "Blocking" : "Block"}
            </Button>
          </div>
        }
      >
        <div ref={top} tabIndex={-1} className="sf-step">
          {failed}
          <ul className="ac-list">
            <li>You no longer see each other&apos;s games, or ask to play in them.</li>
            <li>{person.name} loses any spot or request in your upcoming games.</li>
            <li>You keep a spot you already have in theirs, until you leave it.</li>
            <li>
              You can still both be in someone else&apos;s game. Its chat no longer shows you what{" "}
              {person.name} writes.
            </li>
          </ul>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={person.name}
      lead={<Avatar picture={person.picture} className="sf-av" />}
    >
      <div className="v1-rows">
        {children}
        <MenuRow
          icon="flag"
          title={about?.messageId ? "Report message" : "Report"}
          onClick={() => setStep("report")}
        />
        <MenuRow icon="block" title="Block" danger onClick={() => setStep("block")} />
      </div>
    </Sheet>
  );
}

export function MenuRow({
  icon,
  title,
  danger,
  onClick,
}: {
  icon: IconName;
  title: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={danger ? "v1-opt is-danger" : "v1-opt"} onClick={onClick}>
      <span className="v1-opt-ic">
        <Icon name={icon} size={20} />
      </span>
      <span className="v1-opt-title">{title}</span>
      <Icon name="chevron_right" size={20} className="v1-row-go" />
    </button>
  );
}
