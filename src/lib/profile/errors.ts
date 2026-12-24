// src/lib/profile/errors.ts
// The typed error of a profile photo, mapped by src/lib/api/http.ts.
export const PROFILE_ERRORS = {
  INVALID_INPUT: { status: 400, message: "Check your details and try again." },
  NOT_FOUND: { status: 404, message: "This photo is not available." },
  PHOTO_INVALID: { status: 400, message: "Choose a JPEG, PNG or WebP photo." },
  PHOTO_TOO_LARGE: { status: 413, message: "Choose a photo under 4 MB." },
} as const;

export type ProfileErrorCode = keyof typeof PROFILE_ERRORS;

export class ProfileError extends Error {
  readonly status: number;
  constructor(public readonly code: ProfileErrorCode) {
    super(code);
    this.name = "ProfileError";
    this.status = PROFILE_ERRORS[code].status;
  }
}

export const isProfileError = (e: unknown): e is ProfileError => e instanceof ProfileError;
