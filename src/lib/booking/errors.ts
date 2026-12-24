// src/lib/booking/errors.ts
// The one typed error lib/booking throws (spec §5 error table). Route handlers map it
// to the { error: { code, message } } envelope through src/lib/api/http.ts.

export const BOOKING_ERRORS = {
  INVALID_INPUT: { status: 400, message: "Check your details and try again." },
  FORBIDDEN: { status: 403, message: "You can't do that for this game." },
  NOT_FOUND: { status: 404, message: "This game is not available." },
  OWN_GAME: { status: 409, message: "You're the organizer of this game." },
  GAME_CANCELLED: { status: 409, message: "This game was cancelled." },
  GAME_STARTED: { status: 409, message: "This game has started." },
  GAME_FULL: { status: 409, message: "This game is full." },
  ALREADY_REQUESTED: { status: 409, message: "You already requested a spot." },
  REQUEST_CLOSED: { status: 409, message: "You can't request this game again." },
  INVALID_TRANSITION: { status: 409, message: "That request was already handled." },
  SPOTS_TAKEN: {
    status: 409,
    message: "More players are confirmed than that. Remove a player first.",
  },
  VENUE_GONE: {
    status: 409,
    message: "That venue was removed. Pick another or type a place.",
  },
  START_IN_PAST: { status: 422, message: "Start time is in the past." },
  END_BEFORE_START: { status: 422, message: "End time must be after the start." },
} as const;

export type BookingErrorCode = keyof typeof BOOKING_ERRORS;

export class BookingError extends Error {
  readonly status: number;
  constructor(public readonly code: BookingErrorCode) {
    super(code);
    this.name = "BookingError";
    this.status = BOOKING_ERRORS[code].status;
  }
}

export function isBookingError(e: unknown): e is BookingError {
  return e instanceof BookingError;
}
