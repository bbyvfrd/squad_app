"use client";

import { createContext, use } from "react";
import type { MapsSetup } from "@/lib/map/types";

const NONE: MapsSetup = { googleKey: null, search: false };
const Setup = createContext<MapsSetup>(NONE);

// Which map the app shows and whether it can search for places. The server knows, when the page
// is asked for: a key is not built into the app.
export function MapsProvider({ setup, children }: { setup: MapsSetup; children: React.ReactNode }) {
  return <Setup value={setup}>{children}</Setup>;
}

export const useMapsSetup = (): MapsSetup => use(Setup);
