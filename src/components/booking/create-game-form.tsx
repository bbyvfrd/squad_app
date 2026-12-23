"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { SportChip } from "@/components/ui/sport-chip";
import { Stepper } from "@/components/ui/stepper";
import { toast } from "@/components/ui/toast";
import {
  BookingClientError,
  bookingClient,
  bookingErrorMessage,
  newIdempotencyKey,
} from "@/lib/booking/client";
import { bakuLocalToIso, bakuToday } from "@/lib/booking/time";
import {
  CAPACITY_MAX,
  CAPACITY_MIN,
  LOCATION_MAX,
  NOTES_MAX,
  SKILL_LEVELS,
  SPORT_KEYS,
  TITLE_MAX,
  type SkillLevel,
  type SportKey,
} from "@/lib/booking/types";
import { cn } from "@/lib/ui/cn";
import type { IconName } from "@/lib/ui/icon-names";
import { SKILL_LABEL, sportLabel } from "@/lib/ui/mappings";
import { Banner } from "./banner";

// The fields that can be invalid, in screen order: the first one takes the focus.
const CHECKED = ["sport", "title", "date", "start", "end"] as const;
type Errors = Partial<Record<(typeof CHECKED)[number], string>>;

const HALF_TYPED_END = "Finish the end time or clear it";

const NOT_SAVED = {
  title: "Something went wrong. Try again.",
  msg: "Your game was not saved. Nothing you entered is lost.",
};
// No answer from our server, or a 5xx (a gateway, or a failure after the commit): the
// game may have been saved. The retry reuses the key.
const UNCONFIRMED = {
  ...NOT_SAVED,
  msg: "We could not confirm it was saved. It is safe to try again.",
};

function isBakuTime(date: string, time: string): boolean {
  try {
    bakuLocalToIso(date, time);
    return true;
  } catch {
    return false;
  }
}

function check(v: {
  sport: SportKey | null;
  title: string;
  date: string;
  start: string;
  end: string;
  endHalfTyped: boolean;
}): Errors {
  const errors: Errors = {};
  if (!v.sport) errors.sport = "Choose a sport";
  if (!v.title.trim()) errors.title = "Name your game";
  if (!isBakuTime(v.date, "00:00")) errors.date = "Pick a date";
  if (!isBakuTime("2000-01-01", v.start)) errors.start = "Pick a start time";
  // a half typed time has an empty value, which would be sent as no end time
  if (v.endHalfTyped || (v.end && !isBakuTime("2000-01-01", v.end))) {
    errors.end = HALF_TYPED_END;
  } else if (v.end && v.start && v.end <= v.start) {
    errors.end = "End time must be after the start"; // no games across midnight
  }
  return errors;
}

// Port of CreateGame (design/screens/core-loop/screens-create.jsx). The fields use the
// ported v1 form look (core-loop.css .v1-field/.v1-label/.v1-input), not Field + Input,
// whose focus ring is terracotta: the submit is the one spike on this screen.
export function CreateGameForm() {
  const router = useRouter();
  const [sport, setSport] = useState<SportKey | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [capacity, setCapacity] = useState(10);
  const [location, setLocation] = useState("");
  const [level, setLevel] = useState<SkillLevel | null>(null);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<{ title: string; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  // Set before React re-renders, and released only on failure: a second tap, also
  // during the navigation after success, must not create a second game.
  const sent = useRef(false);
  // One per mounted form, made on the first submit and reused by every retry: if the
  // server saved the game and the answer got lost, the retry returns that game.
  const idempotencyKey = useRef<string | null>(null);
  // Sticks once an attempt may have saved the game: a later refusal (signed out, say)
  // answers for that retry only.
  const uncertain = useRef(false);
  const endInput = useRef<HTMLInputElement>(null);

  // After the render that shows the error, with the form enabled again.
  useEffect(() => {
    if (!focus) return;
    const target = document.getElementById(focus.id);
    (target?.querySelector("button") ?? target)?.focus();
  }, [focus]);

  const clear = (name: keyof Errors) => setErrors((e) => ({ ...e, [name]: undefined }));

  function showErrors(found: Errors) {
    setErrors(found);
    const first = CHECKED.find((name) => found[name]);
    if (first) setFocus({ id: `field-${first}` });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sent.current) return;
    setBanner(null);
    const endHalfTyped = !!endInput.current?.validity.badInput;
    const found = check({ sport, title, date, start, end, endHalfTyped });
    showErrors(found);
    if (!sport || Object.keys(found).length > 0) return;

    sent.current = true;
    setBusy(true);
    idempotencyKey.current ??= newIdempotencyKey();
    try {
      const { id, replayed } = await bookingClient.createGame(
        {
          sport,
          title: title.trim(),
          startsAt: bakuLocalToIso(date, start),
          endsAt: end ? bakuLocalToIso(date, end) : null,
          capacity,
          locationText: location.trim() || null,
          skillLevel: level,
          notes: notes.trim() || null,
        },
        idempotencyKey.current,
      );
      toast(
        replayed
          ? { message: "This game was already created", variant: "info" }
          : { message: "Game created", variant: "success" },
      );
      // the game takes the form's place in history, so Back does not return to an empty
      // form, and the refresh drops the cached Home that would still say "No games yet"
      router.replace(`/app/games/${id}`);
      router.refresh();
    } catch (err) {
      // no router.refresh(): offline it would navigate away and lose the input
      sent.current = false;
      setBusy(false);
      const answered = err instanceof BookingClientError;
      const code = answered ? err.code : null;
      if (code === "START_IN_PAST") return showErrors({ start: bookingErrorMessage(err) });
      if (code === "END_BEFORE_START") return showErrors({ end: bookingErrorMessage(err) });
      uncertain.current ||= !answered || err.status >= 500;
      const base = uncertain.current ? UNCONFIRMED : NOT_SAVED;
      setBanner(code === "INVALID_INPUT" ? { ...base, title: bookingErrorMessage(err) } : base);
      setFocus({ id: "create-game-banner" });
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {banner && (
        <div id="create-game-banner" role="alert" tabIndex={-1} className="v1-alert">
          <Banner tone="error" icon="error" title={banner.title} msg={banner.msg} />
        </div>
      )}
      <fieldset disabled={busy} className={cn("v1-form min-w-0", busy && "is-disabled")}>
        <V1Field name="sport" label="Sport" required group error={errors.sport}>
          {({ "aria-describedby": describedBy, ...control }) => (
            <div className="v1-sportgrid" role="group" {...control}>
              {SPORT_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={cn("v1-sporttile", sport === k && "is-sel")}
                  aria-pressed={sport === k}
                  aria-label={sportLabel(k)}
                  aria-describedby={describedBy}
                  onClick={() => {
                    setSport(k);
                    clear("sport");
                  }}
                >
                  <SportChip sport={k} className="v1-sporttile-ic" />
                  <span className="v1-sporttile-nm">{sportLabel(k)}</span>
                </button>
              ))}
            </div>
          )}
        </V1Field>

        <V1Field name="title" label="Title" required error={errors.title}>
          {(control) => (
            <V1Box error={errors.title}>
              <input
                {...control}
                name="title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  clear("title");
                }}
                placeholder="Name your game"
                maxLength={TITLE_MAX}
                autoComplete="off"
                required
              />
            </V1Box>
          )}
        </V1Field>

        <V1Field name="date" label="Date" required error={errors.date}>
          {(control) => (
            <V1Box icon="event" error={errors.date}>
              <input
                {...control}
                name="date"
                type="date"
                value={date}
                min={bakuToday()}
                onChange={(e) => {
                  setDate(e.target.value);
                  clear("date");
                  clear("start"); // the date can be what put the start in the past
                }}
                required
              />
            </V1Box>
          )}
        </V1Field>

        <div className="v1-two">
          <V1Field name="start" label="Start time" required error={errors.start}>
            {(control) => (
              <V1Box icon="schedule" error={errors.start}>
                <input
                  {...control}
                  name="start"
                  type="time"
                  value={start}
                  onChange={(e) => {
                    setStart(e.target.value);
                    clear("start");
                    clear("end"); // judged against the start
                  }}
                  required
                />
              </V1Box>
            )}
          </V1Field>
          <V1Field name="end" label="End time" error={errors.end}>
            {(control) => (
              <V1Box icon="schedule" error={errors.end}>
                <input
                  {...control}
                  ref={endInput}
                  name="end"
                  type="time"
                  value={end}
                  onChange={(e) => {
                    setEnd(e.target.value);
                    clear("end");
                  }}
                  // emptying a half typed time changes no value, so React fires nothing
                  onBlur={({ target }) => {
                    const emptied = !target.value && !target.validity.badInput;
                    if (emptied && errors.end === HALF_TYPED_END) clear("end");
                  }}
                />
              </V1Box>
            )}
          </V1Field>
        </div>

        <V1Field name="capacity" label="Capacity" required group>
          {() => (
            <div className="v1-stepper">
              <Stepper
                value={capacity}
                onChange={setCapacity}
                min={CAPACITY_MIN}
                max={CAPACITY_MAX}
                label="Capacity"
              />
              <span className="v1-stepper-cap">players, including you</span>
            </div>
          )}
        </V1Field>

        <V1Field name="location" label="Location">
          {(control) => (
            <V1Box icon="location_on">
              <input
                {...control}
                name="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Where is it"
                maxLength={LOCATION_MAX}
                autoComplete="off"
              />
            </V1Box>
          )}
        </V1Field>

        <V1Field name="level" label="Skill level" group>
          {(control) => (
            <div className="v1-levels" role="group" {...control}>
              <Chip active={level === null} onClick={() => setLevel(null)}>
                All levels
              </Chip>
              {SKILL_LEVELS.map((l) => (
                <Chip key={l} active={level === l} onClick={() => setLevel(l)}>
                  {SKILL_LABEL[l]}
                </Chip>
              ))}
            </div>
          )}
        </V1Field>

        <V1Field name="notes" label="Notes">
          {(control) => (
            <V1Box area>
              <textarea
                {...control}
                name="notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Rules, what to bring, how to find the pitch"
                maxLength={NOTES_MAX}
              />
            </V1Box>
          )}
        </V1Field>
      </fieldset>
      <div className="v1-formfoot">
        {/* aria-disabled, so it keeps the primary look and the focus while busy.
            select-none: a double tap must not select the label and, after the
            navigation, the whole next page */}
        <Button
          type="submit"
          className="w-full select-none aria-disabled:cursor-progress"
          aria-disabled={busy || undefined}
        >
          {busy ? <span className="v1-spin" aria-hidden /> : <Icon name="add" size={20} />}
          {busy ? "Creating" : "Create game"}
        </Button>
      </div>
    </form>
  );
}

type Control = {
  id: string;
  "aria-labelledby"?: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

// Field (components/ui/field.tsx) in the v1 look: the same ids and aria wiring. A
// `group` is several buttons, so its label names it instead of pointing at one input.
function V1Field({
  name,
  label,
  required,
  group,
  error,
  children,
}: {
  name: string;
  label: string;
  required?: boolean;
  group?: boolean;
  error?: string;
  children: (control: Control) => React.ReactNode;
}) {
  const id = `field-${name}`;
  const errorId = error ? `${id}-error` : undefined;
  const LabelTag = group ? "div" : "label";
  return (
    <div className="v1-field">
      <LabelTag
        className="v1-label"
        id={group ? `${id}-label` : undefined}
        htmlFor={group ? undefined : id}
      >
        {label}
        {required ? (
          <>
            <span className="req" aria-hidden>
              *
            </span>
            {/* an input says it with `required`; a group of buttons has no such state */}
            {group && <span className="sr-only"> required</span>}
          </>
        ) : (
          <>
            {" "}
            <span className="opt">· Optional</span>
          </>
        )}
      </LabelTag>
      {children({
        id,
        "aria-labelledby": group ? `${id}-label` : undefined,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": errorId,
      })}
      {error && (
        <div className="v1-hint is-error" id={errorId}>
          <Icon name="error" size={16} />
          {error}
        </div>
      )}
    </div>
  );
}

function V1Box({
  icon,
  area,
  error,
  children,
}: {
  icon?: IconName;
  area?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("v1-input", area && "is-area", error && "is-error")}>
      {icon && <Icon name={icon} size={20} className="v1-input-ic" />}
      {children}
    </div>
  );
}
