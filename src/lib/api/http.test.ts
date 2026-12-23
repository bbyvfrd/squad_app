// src/lib/api/http.test.ts
import { describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { BookingError } from "@/lib/booking/errors";
import { VenueError } from "@/lib/venues/errors";
import { mutationContext, routeId, toApiErrorResponse } from "./http";

describe("toApiErrorResponse", () => {
  it("maps booking errors to their status and copy", async () => {
    const res = toApiErrorResponse(new BookingError("GAME_FULL"));
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({
      error: { code: "GAME_FULL", message: "This game is full." },
    });
  });
  it("maps venue errors", async () => {
    const res = toApiErrorResponse(new VenueError("VENUE_LIMIT"));
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({
      error: { code: "VENUE_LIMIT", message: "You can list up to 10 venues." },
    });
  });
  it("maps auth errors", async () => {
    const res = toApiErrorResponse(new AuthError("UNAUTHORIZED", 401));
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({
      error: { code: "UNAUTHORIZED", message: "Sign in to continue." },
    });
  });
  it("says when an account is the wrong type", async () => {
    const res = toApiErrorResponse(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({
      error: { code: "WRONG_ACCOUNT_TYPE", message: "This account can't do that." },
    });
  });
  it("hides anything else behind UNEXPECTED and logs only the code", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = toApiErrorResponse(new Error("postgres://user:secret@host"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({
      error: { code: "UNEXPECTED", message: "Something went wrong. Try again." },
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret");
    warn.mockRestore();
  });
});

describe("mutationContext", () => {
  it("detects a bearer and the Supabase auth cookie", () => {
    const req = new Request("http://localhost/x", {
      headers: { authorization: "Bearer abc", cookie: "a=1; sb-ref-auth-token.0=xyz" },
    });
    expect(mutationContext(req)).toEqual({ bearerVerified: true, hasAuthCookie: true });
    expect(mutationContext(new Request("http://localhost/x"))).toEqual({
      bearerVerified: false,
      hasAuthCookie: false,
    });
  });
  it("reads the bearer and the cookie independently", () => {
    const ctx = (headers: Record<string, string>) =>
      mutationContext(new Request("http://localhost/x", { headers }));
    expect(ctx({ authorization: "Bearer abc" })).toEqual({
      bearerVerified: true,
      hasAuthCookie: false,
    });
    expect(ctx({ cookie: "sb-ref-auth-token=xyz" })).toEqual({
      bearerVerified: false,
      hasAuthCookie: true,
    });
  });
  it("detects a chunked Supabase cookie and ignores unrelated ones", () => {
    const ctx = (headers: Record<string, string>) =>
      mutationContext(new Request("http://localhost/x", { headers }));
    expect(ctx({ cookie: "a=1; sb-ref-auth-token.1=xyz" })).toEqual({
      bearerVerified: false,
      hasAuthCookie: true,
    });
    expect(ctx({ cookie: "theme=dark; sb-other=1" })).toEqual({
      bearerVerified: false,
      hasAuthCookie: false,
    });
    expect(ctx({ authorization: "Basic abc" })).toEqual({
      bearerVerified: false,
      hasAuthCookie: false,
    });
  });
});

describe("routeId", () => {
  it("passes a uuid and turns anything else into NOT_FOUND", async () => {
    const id = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
    await expect(routeId(Promise.resolve({ id }))).resolves.toBe(id);
    await expect(routeId(Promise.resolve({ id: "not-a-uuid" }))).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
  it("can throw another module's NOT_FOUND", async () => {
    const venueGone = () => new VenueError("NOT_FOUND");
    await expect(routeId(Promise.resolve({ id: "nope" }), venueGone)).rejects.toBeInstanceOf(
      VenueError,
    );
  });
});
