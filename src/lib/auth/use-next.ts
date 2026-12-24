"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

export const readNext = (): string | null =>
  new URLSearchParams(window.location.search).get("next");

// The address's `next`, for links that carry it on. Not useSearchParams, which would keep the
// auth pages from prerendering: their HTML has the links without it. Whatever is made of it
// goes through routing.ts, which decides if it can be followed.
export const useNext = (): string | null => useSyncExternalStore(never, readNext, () => null);
