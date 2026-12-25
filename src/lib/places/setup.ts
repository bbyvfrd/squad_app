// src/lib/places/setup.ts
import "server-only";
import { config } from "@/lib/config";
import type { MapsSetup } from "@/lib/map/types";
import { hasPlaceSearch } from "./places";

// For the two layouts. The browser key is no secret: Google takes it from our addresses only.
export const mapsSetup = (): MapsSetup => ({
  googleKey: config.googleMapsBrowserKey ?? null,
  search: hasPlaceSearch(),
});
