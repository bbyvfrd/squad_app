"use client";

import { useEffect, useRef, useState } from "react";
import { newIdempotencyKey as newSession } from "@/lib/api/client";
import type { Point } from "@/lib/map/point";
import { placesClient } from "@/lib/places/client";
import { SEARCH_MIN, type PlaceDetail, type PlaceHit } from "@/lib/places/types";

type Answer = { query: string; hits: PlaceHit[] | null }; // null: it failed

// Searches Google Maps for `query`, which the caller holds back while someone is typing.
export function usePlaceSearch(query: string | undefined, near: Point | null, off: boolean) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  // One search from its first letter to the picked place: Google counts them as one.
  const session = useRef<string | null>(null);
  const long = !off && !!query && query.length >= SEARCH_MIN;

  useEffect(() => {
    if (!long) return;
    const controller = new AbortController();
    const { signal } = controller;
    session.current ??= newSession();
    placesClient.search({ q: query, near, session: session.current }, signal).then(
      (hits) => {
        if (!signal.aborted) setAnswer({ query, hits });
      },
      () => {
        if (!signal.aborted) setAnswer({ query, hits: null });
      },
    );
    return () => controller.abort();
  }, [long, query, near]);

  // Counts up when a place starts to open, and when someone goes on to something else meanwhile.
  const turn = useRef(0);
  const goOn = () => void turn.current++;
  useEffect(() => goOn, []);

  // Null when nobody waits for it any more: a slow answer must not pull them back.
  async function open(hit: PlaceHit): Promise<PlaceDetail | null> {
    const mine = ++turn.current;
    try {
      const place = await placesClient.get(hit.id, session.current ?? undefined);
      session.current = null; // the pick ended it
      return mine === turn.current ? place : null;
    } catch (err) {
      if (mine === turn.current) throw err;
      return null;
    }
  }

  return {
    long,
    answer: long ? answer : null, // the last one stays while the next is on its way
    // nothing more is coming for what was asked: it was answered, or is too short to ask for
    settled: query !== undefined && (!long || answer?.query === query),
    open,
    goOn,
  };
}
