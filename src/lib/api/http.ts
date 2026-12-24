// src/lib/api/http.ts
// Shared plumbing for /api/v1 resource handlers (spec §5, §6).
import { NextResponse } from "next/server";
import { isAuthError } from "@/lib/auth/errors";
import { messageFor } from "@/lib/auth/http";
import { BOOKING_ERRORS, BookingError, isBookingError } from "@/lib/booking/errors";
import { idSchema } from "@/lib/booking/schemas";
import { CHAT_ERRORS, isChatError } from "@/lib/chat/errors";
import { isSafetyError, SAFETY_ERRORS } from "@/lib/safety/errors";
import { isVenueError, VENUE_ERRORS } from "@/lib/venues/errors";

const UNEXPECTED = "Something went wrong. Try again.";

export function toApiErrorResponse(err: unknown, req?: Request): NextResponse {
  let code = "UNEXPECTED";
  let status = 500;
  let message = UNEXPECTED;
  if (isBookingError(err)) {
    code = err.code;
    status = err.status;
    message = BOOKING_ERRORS[err.code].message;
  } else if (isVenueError(err)) {
    code = err.code;
    status = err.status;
    message = VENUE_ERRORS[err.code].message;
  } else if (isChatError(err)) {
    code = err.code;
    status = err.status;
    message = CHAT_ERRORS[err.code].message;
  } else if (isSafetyError(err)) {
    code = err.code;
    status = err.status;
    message = SAFETY_ERRORS[err.code].message;
  } else if (isAuthError(err)) {
    code = err.code;
    status = err.status;
    message = messageFor(err.code);
  }
  // Logging policy: the code and request id only, never the error, request or body.
  console.warn(
    JSON.stringify({
      event: "api_error",
      code,
      requestId: req?.headers.get("x-request-id") ?? undefined,
    }),
  );
  return NextResponse.json({ error: { code, message } }, { status });
}

// Context for assertBrowserMutation. Call AFTER requireUser(req) succeeded: getCurrentUser
// never falls back to the cookie when a Bearer is present but invalid, so a Bearer header
// that got this far was verified.
export function mutationContext(req: Request): { bearerVerified: boolean; hasAuthCookie: boolean } {
  return {
    bearerVerified: /^Bearer\s+\S+/i.test(req.headers.get("authorization") ?? ""),
    hasAuthCookie: /(?:^|;\s*)sb-[^=;]*-auth-token/.test(req.headers.get("cookie") ?? ""),
  };
}

export async function readJson(req: Request): Promise<unknown> {
  return req.json().catch(() => null);
}

// `notFound` makes the error for a malformed id, so each resource answers in its own words.
export async function routeId(
  params: Promise<{ id: string }>,
  notFound: () => Error = () => new BookingError("NOT_FOUND"),
): Promise<string> {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) throw notFound();
  return id;
}
