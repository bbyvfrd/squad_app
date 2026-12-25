// src/lib/places/errors.ts
// The typed error lib/places throws, mapped by src/lib/api/http.ts.

export const PLACE_ERRORS = {
  INVALID_INPUT: { status: 400, message: "Check what you typed and try again." },
  NOT_FOUND: { status: 404, message: "Google Maps doesn't have this place any more." },
  // no key, a used up allowance, or no answer from Google: nothing the person can change
  PLACES_OFF: { status: 503, message: "Place search isn't available right now." },
} as const;

export type PlaceErrorCode = keyof typeof PLACE_ERRORS;

export class PlaceError extends Error {
  readonly status: number;
  constructor(public readonly code: PlaceErrorCode) {
    super(code);
    this.name = "PlaceError";
    this.status = PLACE_ERRORS[code].status;
  }
}

export function isPlaceError(e: unknown): e is PlaceError {
  return e instanceof PlaceError;
}
