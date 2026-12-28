"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export const useReducedMotion = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );

// Plays a scene once: the beat goes up by one after each wait (ms), and rests on the last.
// With reduced motion the scene is at its last beat from the start. `waits` must be a constant.
export function useBeats(waits: readonly number[]): number {
  const reduced = useReducedMotion();
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (reduced || beat >= waits.length) return;
    const timer = setTimeout(() => setBeat(beat + 1), waits[beat]);
    return () => clearTimeout(timer);
  }, [beat, reduced, waits]);
  return reduced ? waits.length : beat;
}
