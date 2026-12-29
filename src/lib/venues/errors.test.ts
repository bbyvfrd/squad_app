// src/lib/venues/errors.test.ts
import { expect, it } from "vitest";
import { isVenueError, VENUE_ERRORS, VenueError } from "./errors";

it("carries the status and message of its code", () => {
  expect(VENUE_ERRORS).toEqual({
    INVALID_INPUT: { status: 400, message: "Check your details and try again." },
    NOT_FOUND: { status: 404, message: "This venue is not available." },
    VENUE_LIMIT: { status: 409, message: "You can list up to 10 venues." },
    PHOTO_INVALID: { status: 400, message: "Choose a JPEG, PNG or WebP photo." },
    PHOTO_LIMIT: { status: 409, message: "A venue can have up to 8 photos." },
    PHOTO_TOO_LARGE: { status: 413, message: "Choose a photo under 4 MB." },
  });
  const err = new VenueError("VENUE_LIMIT");
  expect(err.status).toBe(409);
  expect(isVenueError(err)).toBe(true);
  expect(isVenueError(new Error("VENUE_LIMIT"))).toBe(false);
});
