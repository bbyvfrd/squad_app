// src/lib/venues/errors.ts
// The typed error lib/venues throws (venues spec §6), mapped by src/lib/api/http.ts. A
// wrong account type is an AuthError instead, thrown by lib/auth/account.ts.
import { PHOTO_CAP } from "./types";

export const VENUE_ERRORS = {
  INVALID_INPUT: { status: 400, message: "Check your details and try again." },
  NOT_FOUND: { status: 404, message: "This venue is not available." },
  VENUE_LIMIT: { status: 409, message: "You can list up to 10 venues." },
  PHOTO_INVALID: { status: 400, message: "Choose a JPEG, PNG or WebP photo." },
  PHOTO_LIMIT: { status: 409, message: `A venue can have up to ${PHOTO_CAP} photos.` },
  PHOTO_TOO_LARGE: { status: 413, message: "Choose a photo under 4 MB." },
} as const;

export type VenueErrorCode = keyof typeof VENUE_ERRORS;

export class VenueError extends Error {
  readonly status: number;
  constructor(public readonly code: VenueErrorCode) {
    super(code);
    this.name = "VenueError";
    this.status = VENUE_ERRORS[code].status;
  }
}

export function isVenueError(e: unknown): e is VenueError {
  return e instanceof VenueError;
}
