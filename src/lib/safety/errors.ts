// src/lib/safety/errors.ts
// The typed error lib/safety throws. Route handlers map it through src/lib/api/http.ts.
export const SAFETY_ERRORS = {
  INVALID_INPUT: { status: 400, message: "Check your details and try again." },
  NOT_FOUND: { status: 404, message: "This player is not available." },
} as const;
export type SafetyErrorCode = keyof typeof SAFETY_ERRORS;

export class SafetyError extends Error {
  readonly status: number;
  constructor(public readonly code: SafetyErrorCode) {
    super(code);
    this.name = "SafetyError";
    this.status = SAFETY_ERRORS[code].status;
  }
}

export function isSafetyError(e: unknown): e is SafetyError {
  return e instanceof SafetyError;
}
