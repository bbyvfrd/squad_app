"use client";

// The sports picked in the introduction, before there is an account to save them on. They wait
// in this tab until "How will you use SQUAD?", which starts with them and saves them.
import { useMemo, useSyncExternalStore } from "react";
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";

const KEY = "squad.picked-sports";
const listeners = new Set<() => void>();
let kept = ""; // where the browser refuses storage

function read(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return kept;
  }
}

export function setPickedSports(sports: SportKey[]) {
  kept = sports.join(",");
  try {
    sessionStorage.setItem(KEY, kept);
  } catch {
    // `kept` has them
  }
  listeners.forEach((tell) => tell());
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};

export function usePickedSports(): SportKey[] {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  return useMemo(() => {
    const names = raw.split(",");
    // in the order they were picked, and only what is still a sport
    return names.flatMap((name) => SPORT_KEYS.filter((sport) => sport === name));
  }, [raw]);
}
