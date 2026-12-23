// src/components/venues/venue-picker.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { EmptyBlock } from "@/components/booking/empty-block";
import { V1Box } from "@/components/booking/v1-field";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { SportChip } from "@/components/ui/sport-chip";
import { LOCATION_MAX, type Page, type SportKey } from "@/lib/booking/types";
import { sportLabel } from "@/lib/ui/mappings";
import { venuesClient } from "@/lib/venues/client";
import { searchText } from "@/lib/venues/filters";
import { venuePlace } from "@/lib/venues/format";
import type { VenueSummary } from "@/lib/venues/types";
import type { Place } from "./location-field";
import { VenuePrice } from "./venue-card";
import { VenueSkeleton } from "./venue-skeleton";

const TYPING_PAUSE = 250; // ms

type Props = { sport: SportKey | null; onPick: (place: Place) => void };

// Port of PickerSheet (design/screens/venues/screens-venues-v1.jsx, board 54).
export function VenuePicker({
  open,
  onClose,
  ...picker
}: Props & { open: boolean; onClose: () => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Location"
      sub="SQUAD doesn't book venues. Arrange it with the venue directly."
    >
      {/* mounted only while the sheet is open, so each opening starts over */}
      <PickerBody {...picker} />
    </Sheet>
  );
}

// What one search answered, or that it failed. `sport` is absent when none is chosen.
type Answer = { query: string | undefined; attempt: number } & (
  | { failed: true }
  | { failed: false; sport?: Page<VenueSummary>; all: Page<VenueSummary> }
);

function PickerBody({ sport, onPick }: Props) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState<string>(); // what was last asked for
  const [attempt, setAttempt] = useState(0); // moves on Try again
  const [answer, setAnswer] = useState<Answer | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const typed = text.trim();
  const wanted = searchText(text);
  // too long for a name or address search; it can still be used as the place
  const unsearchable = typed !== "" && wanted === undefined;

  useEffect(() => {
    if (unsearchable) return;
    const timer = setTimeout(() => setQuery(wanted), TYPING_PAUSE);
    return () => clearTimeout(timer);
  }, [wanted, unsearchable]);

  // The chosen sport's venues, then everyone's. An answer that a later search has
  // overtaken is dropped.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      sport ? venuesClient.list({ sport, q: query }, signal) : undefined,
      venuesClient.list({ q: query }, signal),
    ]).then(
      ([ofSport, all]) => {
        if (!signal.aborted) setAnswer({ query, attempt, failed: false, sport: ofSport, all });
      },
      () => {
        if (!signal.aborted) setAnswer({ query, attempt, failed: true });
      },
    );
    return () => controller.abort();
  }, [sport, query, attempt]);

  // Whether the answer is for what is in the box now.
  const settled = answer !== null && answer.query === wanted && answer.attempt === attempt;
  const failed = !!answer?.failed && answer.query === query && answer.attempt === attempt;

  return (
    <>
      <V1Box icon="search">
        <input
          ref={input}
          type="text"
          aria-label="Search venues or type a place"
          placeholder="Search venues or type a place"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={LOCATION_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (!unsearchable) setQuery(wanted);
          }}
        />
        {text && (
          <button
            type="button"
            className="vv-clear"
            aria-label="Clear"
            onClick={() => {
              setText("");
              input.current?.focus(); // the button goes away
            }}
          >
            <Icon name="close" size={20} />
          </button>
        )}
      </V1Box>
      <div className="vv-sheetlist">
        {!unsearchable && <Results answer={answer} failed={failed} sport={sport} onPick={onPick} />}
        {failed && !unsearchable && (
          <EmptyBlock
            icon="cloud_off"
            title="Venues didn't load"
            sub="Check your connection, then try again."
          >
            <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
              <Icon name="refresh" size={20} />
              Try again
            </Button>
          </EmptyBlock>
        )}
        {typed && (
          <button
            type="button"
            className="vv-pick"
            onClick={() => onPick({ kind: "typed", text: typed })}
          >
            <span className="vv-plainic">
              <Icon name="edit" size={24} />
            </span>
            <span className="vv-body">
              <span className="vv-name">Use &quot;{typed}&quot;</span>{" "}
              <span className="vv-addr">As typed, not a listed venue</span>
            </span>
          </button>
        )}
        {!unsearchable && answer && !answer.failed && (
          <>
            {typed && settled && answer.all.items.length === 0 && !answer.sport?.items.length && (
              <p className="vv-note" role="status">
                No listed venue matches.
              </p>
            )}
            {(answer.sport?.nextCursor || answer.all.nextCursor) && (
              <p className="v1-more">Search to see more venues.</p>
            )}
          </>
        )}
      </div>
    </>
  );
}

// Browsing shows the chosen sport's venues and then the others; a search shows one list
// in the same order.
function Results({
  answer,
  failed,
  sport,
  onPick,
}: Props & { answer: Answer | null; failed: boolean }) {
  if (!answer || answer.failed) {
    if (failed) return null;
    return (
      <div aria-busy="true" className="vv-sheetlist">
        <span className="sr-only">Loading venues</span>
        <VenueSkeleton />
        <VenueSkeleton />
        <VenueSkeleton />
      </div>
    );
  }
  const chosen = answer.sport?.items ?? [];
  // by sport, not by what is in the first list: its next page is not under "Other venues"
  const others = sport
    ? answer.all.items.filter((v) => !v.sports.includes(sport))
    : answer.all.items;
  const row = (venue: VenueSummary) => <PickRow key={venue.id} venue={venue} onPick={onPick} />;
  if (answer.query) return <>{[...chosen, ...others].map(row)}</>;
  const groups: [string, VenueSummary[]][] = sport
    ? [
        [`${sportLabel(sport)} venues`, chosen],
        ["Other venues", others],
      ]
    : [["Venues", others]];
  return (
    <>
      {groups.map(
        ([title, venues]) =>
          venues.length > 0 && (
            <div key={title} className="vv-sheetlist">
              <h2 className="vv-group">{title}</h2>
              {venues.map(row)}
            </div>
          ),
      )}
    </>
  );
}

function PickRow({ venue, onPick }: { venue: VenueSummary; onPick: Props["onPick"] }) {
  return (
    <button type="button" className="vv-pick" onClick={() => onPick({ kind: "venue", venue })}>
      <SportChip sport={venue.sports[0]} />
      <span className="vv-body">
        <span className="vv-name">{venue.name}</span>{" "}
        <span className="vv-addr">{venuePlace(venue)}</span> <VenuePrice price={venue.price} />
      </span>
    </button>
  );
}
