"use client";

import { useSyncExternalStore } from "react";
import { goBack } from "@/lib/ui/go-back";

// Which step of the introduction is open. It lives in the address (/welcome#request), so the
// phone's own Back goes one step back, a reload stays, and sign-up can return to the last step.
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("hashchange", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("hashchange", listener);
  };
}

const address = (step: string) => `${window.location.pathname}${window.location.search}#${step}`;

export function useStep(steps: readonly string[]) {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => "",
  );
  const index = Math.max(0, steps.indexOf(hash));

  function next() {
    if (index === steps.length - 1) return;
    window.history.pushState({ fromStep: true }, "", address(steps[index + 1]));
    tell();
  }
  function back() {
    if (index === 0) return;
    // the step before is in the history, unless someone arrived in the middle
    const state = window.history.state as { fromStep?: boolean } | null;
    if (state?.fromStep) return void goBack();
    window.history.replaceState(null, "", address(steps[index - 1]));
    tell();
  }
  return { index, next, back };
}
