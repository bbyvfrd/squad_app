"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SpotField } from "@/components/map/spot-field";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { SportChip } from "@/components/ui/sport-chip";
import { Stepper } from "@/components/ui/stepper";
import { toast } from "@/components/ui/toast";
import { CityField } from "@/components/venues/city-field";
import { LocationField, type Place } from "@/components/venues/location-field";
import {
  BookingClientError,
  bookingClient,
  bookingErrorMessage,
  newIdempotencyKey,
} from "@/lib/booking/client";
import { BOOKING_ERRORS } from "@/lib/booking/errors";
import {
  gameEdits,
  placeChanged,
  timeChanged,
  type EditableFields,
  type GameFields,
} from "@/lib/booking/edit";
import { bakuLocalToIso, bakuToday } from "@/lib/booking/time";
import {
  CAPACITY_MAX,
  CAPACITY_MIN,
  LOCATION_MAX,
  NOTES_MAX,
  SKILL_LEVELS,
  TITLE_MAX,
  type SkillLevel,
  type SportKey,
} from "@/lib/booking/types";
import type { Point } from "@/lib/map/point";
import { cn } from "@/lib/ui/cn";
import { SKILL_LABEL, sportLabel } from "@/lib/ui/mappings";
import type { City, CityOnMap, VenueSummary } from "@/lib/venues/types";
import { Banner } from "./banner";
import { SportGrid, V1Box, V1Field } from "./v1-field";

// The fields that can be invalid, in screen order: the first one takes the focus.
// (only the server can refuse the last two: when players were confirmed meanwhile, and when
// the picked venue was removed)
const CHECKED = ["sport", "title", "date", "start", "end", "capacity", "location"] as const;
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

const EDIT_NOT_SAVED = "Your changes were not saved. Nothing you entered is lost.";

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
// With `editing` it changes that game instead. It has no board: it is the same form, with a
// sport that stays and a capacity that can't go under the confirmed players.
export function CreateGameForm({
  venues,
  initialVenue,
  venueGone,
  cities = [],
  initialCity = null,
  fields,
  editing,
}: {
  venues: boolean; // false while no venue is listed: the location is plain text
  initialVenue?: VenueSummary; // from "Create game here" on a venue page
  venueGone?: boolean; // that venue was removed since
  cities?: CityOnMap[]; // for a typed place; without them the form doesn't ask
  initialCity?: City | null;
  fields?: GameFields; // to start with: a past game's from "Play again", or the edited one's
  editing?: {
    id: string;
    confirmed: number; // the organizer included
    waiting: number; // the pending requests
    full: boolean;
  };
}) {
  const router = useRouter();
  const [sport, setSport] = useState<SportKey | null>(fields?.sport ?? null);
  const [title, setTitle] = useState(fields?.title ?? "");
  const [date, setDate] = useState(fields?.date ?? "");
  const [start, setStart] = useState(fields?.start ?? "");
  const [end, setEnd] = useState(fields?.end ?? "");
  const [capacity, setCapacity] = useState(fields?.capacity ?? 10);
  const [place, setPlace] = useState<Place>(
    initialVenue
      ? { kind: "venue", venue: initialVenue }
      : fields?.place
        ? { kind: "typed", text: fields.place }
        : null,
  );
  const [city, setCity] = useState(initialCity?.key ?? ""); // kept while the place changes
  const [point, setPoint] = useState<Point | null>(fields?.point ?? null); // of a typed place
  const [level, setLevel] = useState<SkillLevel | null>(fields?.skillLevel ?? null);
  const [notes, setNotes] = useState(fields?.notes ?? "");
  const [errors, setErrors] = useState<Errors>(
    venueGone ? { location: BOOKING_ERRORS.VENUE_GONE.message } : {},
  );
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
    (target?.querySelector<HTMLElement>("button:enabled") ?? target)?.focus();
  }, [focus]);

  const typedPlace = place?.kind === "typed" ? place.text.trim() : "";
  // a listed venue brings its own city, and a city without a place is refused
  const asksCity = !!typedPlace && cities.length > 0;

  const values: EditableFields = {
    title: title.trim(),
    date,
    start,
    end,
    capacity,
    skillLevel: level,
    notes: notes.trim(),
    place: {
      locationText: typedPlace || null,
      city: (asksCity && city) || null,
      point: typedPlace ? point : null,
      venueId: place?.kind === "venue" ? place.venue.id : null,
    },
  };
  const [initial] = useState(values); // what an edit is compared with
  const others = editing ? editing.confirmed - 1 + editing.waiting : 0;
  const moved = timeChanged(initial, values) || placeChanged(initial, values);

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

    if (editing) return saveEdit(editing.id);

    sent.current = true;
    setBusy(true);
    idempotencyKey.current ??= newIdempotencyKey();
    try {
      const { id, replayed } = await bookingClient.createGame(
        {
          sport,
          title: values.title,
          startsAt: bakuLocalToIso(date, start),
          endsAt: end ? bakuLocalToIso(date, end) : null,
          capacity,
          ...values.place,
          skillLevel: level,
          notes: values.notes || null,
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
      if (failedOnField(err)) return;
      const answered = err instanceof BookingClientError;
      uncertain.current ||= !answered || err.status >= 500;
      const base = uncertain.current ? UNCONFIRMED : NOT_SAVED;
      const refused = answered && err.code === "INVALID_INPUT";
      setBanner(refused ? { ...base, title: bookingErrorMessage(err) } : base);
      setFocus({ id: "create-game-banner" });
    }
  }

  // Releases the form after a failure, and puts one that a field explains beside that field.
  function failedOnField(err: unknown): boolean {
    sent.current = false;
    setBusy(false);
    const code = err instanceof BookingClientError ? err.code : null;
    const message = bookingErrorMessage(err);
    if (code === "START_IN_PAST") showErrors({ start: message });
    else if (code === "END_BEFORE_START") showErrors({ end: message });
    else if (code === "SPOTS_TAKEN") showErrors({ capacity: message });
    else if (code === "VENUE_GONE") {
      setPlace(null);
      showErrors({ location: message });
    } else return false;
    return true;
  }

  async function saveEdit(id: string) {
    const edits = gameEdits(initial, values);
    sent.current = true;
    setBusy(true);
    try {
      if (Object.keys(edits).length > 0) {
        await bookingClient.editGame(id, edits);
        toast({ message: "Changes saved", variant: "success" });
      }
      router.replace(`/app/games/${id}`);
      router.refresh();
    } catch (err) {
      if (failedOnField(err)) {
        // someone was confirmed meanwhile: get the new lowest capacity
        if ((err as BookingClientError).code === "SPOTS_TAKEN") router.refresh();
        return;
      }
      const refused = err instanceof BookingClientError && err.status < 500;
      // the same edit can be sent twice, so a retry is safe either way
      setBanner({
        title: bookingErrorMessage(err),
        msg: refused ? EDIT_NOT_SAVED : UNCONFIRMED.msg,
      });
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
        {editing && sport ? (
          <div className="v1-field">
            <div className="v1-label">Sport</div>
            <div className="v1-fixed">
              <SportChip sport={sport} />
              {sportLabel(sport)}
            </div>
            <div className="v1-hint">Players asked to play this sport, so it stays.</div>
          </div>
        ) : (
          <V1Field name="sport" label="Sport" required group error={errors.sport}>
            {({ "aria-describedby": describedBy, ...control }) => (
              <SportGrid
                {...control}
                describedBy={describedBy}
                selected={sport ? [sport] : []}
                onToggle={(k) => {
                  setSport(k);
                  clear("sport");
                }}
              />
            )}
          </V1Field>
        )}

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

        <V1Field
          name="capacity"
          label="Capacity"
          required
          group
          hint={editing && capacityHint(editing)}
          error={errors.capacity}
        >
          {(control) => (
            <div {...control} role="group" className="v1-stepper">
              <Stepper
                value={capacity}
                onChange={(n) => {
                  setCapacity(n);
                  clear("capacity");
                }}
                min={Math.max(CAPACITY_MIN, editing?.confirmed ?? 0)}
                max={CAPACITY_MAX}
                label="Capacity"
              />
              <span className="v1-stepper-cap">players, including you</span>
            </div>
          )}
        </V1Field>

        {venues ? (
          <LocationField
            value={place}
            sport={sport}
            error={errors.location}
            onChange={(p) => {
              setPlace(p);
              setPoint(null); // another place is another spot
              clear("location");
            }}
          />
        ) : (
          <V1Field name="location" label="Location" error={errors.location}>
            {(control) => (
              <V1Box icon="location_on" error={errors.location}>
                <input
                  {...control}
                  name="location"
                  value={place?.kind === "typed" ? place.text : ""}
                  onChange={(e) => {
                    setPlace({ kind: "typed", text: e.target.value });
                    if (!e.target.value.trim()) setPoint(null); // another place comes next
                    clear("location");
                  }}
                  placeholder="Where is it"
                  maxLength={LOCATION_MAX}
                  autoComplete="off"
                />
              </V1Box>
            )}
          </V1Field>
        )}

        {asksCity && (
          <CityField
            cities={cities}
            value={city}
            onChange={setCity}
            hint="Players can filter games by city."
          />
        )}

        {typedPlace && (
          <SpotField
            value={point}
            onChange={setPoint}
            near={cities.find((c) => c.key === city)?.center ?? null}
            hint="Players see the game on the map and get directions to it."
          />
        )}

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
        {/* always there, so that a screen reader hears it when it fills */}
        {editing && (
          <p className="v1-formnote" role="status">
            {moved &&
              others > 0 &&
              `${others} ${others === 1 ? "player sees" : "players see"} what changed. Nobody loses their spot.`}
          </p>
        )}
        {/* aria-disabled, so it keeps the primary look and the focus while busy.
            select-none: a double tap must not select the label and, after the
            navigation, the whole next page */}
        <Button
          type="submit"
          className="w-full select-none aria-disabled:cursor-progress"
          aria-disabled={busy || undefined}
        >
          {busy ? (
            <span className="v1-spin" aria-hidden />
          ) : (
            !editing && <Icon name="add" size={20} />
          )}
          {editing ? (busy ? "Saving" : "Save changes") : busy ? "Creating" : "Create game"}
        </Button>
      </div>
    </form>
  );
}

// Why the capacity stops where it does, and what more of it does for a waitlist.
function capacityHint({
  confirmed,
  waiting,
  full,
}: {
  confirmed: number;
  waiting: number;
  full: boolean;
}) {
  if (full && waiting > 0) return `Add spots to approve players from the waitlist (${waiting}).`;
  if (confirmed > CAPACITY_MIN) return `${confirmed} players are confirmed, so it can't go lower.`;
}
