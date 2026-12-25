"use client";

import { useEffect, useState } from "react";
import { EmptyBlock } from "@/components/booking/empty-block";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { SportChip } from "@/components/ui/sport-chip";
import { VenuePrice } from "@/components/venues/venue-card";
import { VenueSkeleton } from "@/components/venues/venue-skeleton";
import type { Page, SportKey } from "@/lib/booking/types";
import { sportLabel } from "@/lib/ui/mappings";
import { venuesClient } from "@/lib/venues/client";
import { venuePlace } from "@/lib/venues/format";
import type { VenueSummary } from "@/lib/venues/types";

type Props = {
  query: string | undefined;
  sport: SportKey | null; // its venues come first
  onPick: (venue: VenueSummary) => void;
};

// What one search answered, or that it failed. `sport` is absent when none is chosen.
type Answer = { query: string | undefined; attempt: number } & (
  | { failed: true }
  | { failed: false; sport?: Page<VenueSummary>; all: Page<VenueSummary> }
);

// The venues of SQUAD in the location screen. Browsing shows the chosen sport's and then the
// others; a search shows one list in the same order.
export function VenueResults({ query, sport, onPick }: Props) {
  const [attempt, setAttempt] = useState(0); // moves on Try again
  const [answer, setAnswer] = useState<Answer | null>(null);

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

  if (answer?.failed && answer.query === query && answer.attempt === attempt) {
    return (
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
    );
  }
  if (!answer || answer.failed) {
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
  const groups: [string, VenueSummary[]][] = answer.query
    ? [["SQUAD venues", [...chosen, ...others]]]
    : sport
      ? [
          [`${sportLabel(sport)} venues`, chosen],
          ["Other venues", others],
        ]
      : [["Venues", others]];
  return (
    <>
      {!answer.query && answer.all.items.length > 0 && (
        <p className="vv-note">
          <Icon name="info" size={20} />
          <span>SQUAD doesn&apos;t book venues.</span>
        </p>
      )}
      {groups.map(
        ([title, venues]) =>
          (venues.length > 0 || answer.query) && (
            <section key={title} className="vv-sheetlist" aria-label={title}>
              <h3 className="vv-group">{title}</h3>
              {venues.map((venue) => (
                <VenueRow key={venue.id} venue={venue} onPick={onPick} />
              ))}
              {venues.length === 0 && (
                <p className="lc-none" role="status">
                  No venue matches.
                </p>
              )}
            </section>
          ),
      )}
      {(answer.sport?.nextCursor || answer.all.nextCursor) && (
        <p className="v1-more">Search to see more venues.</p>
      )}
    </>
  );
}

function VenueRow({ venue, onPick }: { venue: VenueSummary; onPick: Props["onPick"] }) {
  return (
    <button type="button" className="vv-pick" onClick={() => onPick(venue)}>
      <SportChip sport={venue.sports[0]} />
      <span className="vv-body">
        <span className="vv-name">{venue.name}</span>{" "}
        <span className="vv-addr">{venuePlace(venue)}</span> <VenuePrice price={venue.price} />
      </span>
    </button>
  );
}
