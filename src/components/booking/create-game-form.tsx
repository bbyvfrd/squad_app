"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { SportChip } from "@/components/ui/sport-chip";
import { Stepper } from "@/components/ui/stepper";
import { BookingClientError, bookingClient } from "@/lib/booking/client";
import { BOOKING_ERRORS } from "@/lib/booking/errors";
import { bakuLocalToIso, bakuToday } from "@/lib/booking/time";
import { CAPACITY_MAX, CAPACITY_MIN, SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { cn } from "@/lib/ui/cn";
import { SPORT_UI } from "@/lib/ui/mappings";

const FALLBACK = "Something went wrong. Try again.";

// Port of CreateGame (design-handoff/core-loop/screens-create.jsx), the tracer
// fields only: sport, title, date, start time and capacity. The fields use the
// ported v1 form look (core-loop.css .v1-field/.v1-label/.v1-input), whose focus
// ring and required marks are not terracotta: the submit is the one spike.
function Required() {
  return (
    <span className="req" aria-hidden>
      *
    </span>
  );
}

export function CreateGameForm() {
  const router = useRouter();
  const [sport, setSport] = useState<SportKey | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [capacity, setCapacity] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!sport || !title.trim() || !date || !start) {
      setError(BOOKING_ERRORS.INVALID_INPUT.message);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { id } = await bookingClient.createGame({
        sport,
        title,
        startsAt: bakuLocalToIso(date, start),
        capacity,
      });
      router.push(`/app/games/${id}`);
    } catch (err) {
      setError(err instanceof BookingClientError ? err.message : FALLBACK);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {error && (
        <div className="v1-alert">
          <Alert variant="error" title={error} />
        </div>
      )}
      <div className="v1-form">
        <div className="v1-field">
          <div className="v1-label" id="field-sport-label">
            Sport
            <Required />
          </div>
          <div className="v1-sportgrid" role="group" aria-labelledby="field-sport-label">
            {SPORT_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className={cn("v1-sporttile", sport === k && "is-sel")}
                aria-pressed={sport === k}
                aria-label={SPORT_UI[k].label}
                onClick={() => setSport(k)}
              >
                <SportChip sport={k} className="v1-sporttile-ic" />
                <span className="v1-sporttile-nm">{SPORT_UI[k].label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="v1-field">
          <label className="v1-label" htmlFor="field-title">
            Title
            <Required />
          </label>
          <div className="v1-input">
            <input
              id="field-title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Name your game"
              maxLength={80}
              autoComplete="off"
              required
            />
          </div>
        </div>

        <div className="v1-field">
          <label className="v1-label" htmlFor="field-date">
            Date
            <Required />
          </label>
          <div className="v1-input">
            <Icon name="event" size={20} className="v1-input-ic" />
            <input
              id="field-date"
              name="date"
              type="date"
              value={date}
              min={bakuToday()}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="v1-field">
          <label className="v1-label" htmlFor="field-start">
            Start time
            <Required />
          </label>
          <div className="v1-input">
            <Icon name="schedule" size={20} className="v1-input-ic" />
            <input
              id="field-start"
              name="start"
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="v1-field">
          <div className="v1-label">
            Capacity
            <Required />
          </div>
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
        </div>
      </div>
      <div className="v1-formfoot">
        <Button type="submit" className="w-full" disabled={busy}>
          <Icon name="add" size={20} />
          Create game
        </Button>
      </div>
    </form>
  );
}
