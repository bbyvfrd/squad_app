// src/app/api/v1/games/[id]/participations/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { BookingError } from "@/lib/booking/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/booking/participations", () => ({
  requestSpot: vi.fn(),
  listRequestsForOrganizer: vi.fn(),
}));

import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { listRequestsForOrganizer, requestSpot } from "@/lib/booking/participations";
import { GET, POST } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const url = `http://localhost/api/v1/games/${ID}/participations`;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("/api/v1/games/:id/participations", () => {
  it("GET lists requests for the organizer", async () => {
    vi.mocked(listRequestsForOrganizer).mockResolvedValue([]);
    const res = await GET(new Request(url), ctx(ID));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ requests: [] });
  });
  it("GET maps FORBIDDEN for anyone else", async () => {
    vi.mocked(listRequestsForOrganizer).mockRejectedValue(new BookingError("FORBIDDEN"));
    expect((await GET(new Request(url), ctx(ID))).status).toBe(403);
  });
  it("POST requests a spot with 201", async () => {
    vi.mocked(requestSpot).mockResolvedValue({
      id: "p1",
      status: "requested",
      waitlistPosition: null,
    });
    const res = await POST(new Request(url, { method: "POST", body: "{}" }), ctx(ID));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({
      participation: { id: "p1", status: "requested", waitlistPosition: null },
    });
    expect(requestSpot).toHaveBeenCalledWith("u1", ID, undefined, null);
  });
  it("POST passes the note on trimmed, and refuses one that is too long", async () => {
    vi.mocked(requestSpot).mockResolvedValue({
      id: "p1",
      status: "requested",
      waitlistPosition: null,
    });
    const post = (body: unknown) =>
      POST(new Request(url, { method: "POST", body: JSON.stringify(body) }), ctx(ID));
    expect((await post({ note: "  I play in goal " })).status).toBe(201);
    expect(requestSpot).toHaveBeenLastCalledWith("u1", ID, undefined, "I play in goal");
    expect((await post({ note: "   " })).status).toBe(201);
    expect(requestSpot).toHaveBeenLastCalledWith("u1", ID, undefined, null);
    vi.mocked(requestSpot).mockClear();
    expect((await post({ note: "a".repeat(201) })).status).toBe(400);
    expect((await post({ note: 5 })).status).toBe(400);
    expect(requestSpot).not.toHaveBeenCalled();
  });
  it("POST needs no body", async () => {
    vi.mocked(requestSpot).mockResolvedValue({
      id: "p1",
      status: "requested",
      waitlistPosition: null,
    });
    expect((await POST(new Request(url, { method: "POST" }), ctx(ID))).status).toBe(201);
  });
  it("POST runs the CSRF gate with the request context before writing", async () => {
    vi.mocked(requestSpot).mockResolvedValue({
      id: "p1",
      status: "requested",
      waitlistPosition: null,
    });
    const req = new Request(url, { method: "POST", body: "{}" });
    await POST(req, ctx(ID));
    expect(assertBrowserMutation).toHaveBeenCalledWith(req, {
      bearerVerified: false,
      hasAuthCookie: false,
    });
    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    vi.mocked(requestSpot).mockClear();
    expect((await POST(new Request(url, { method: "POST" }), ctx(ID))).status).toBe(403);
    expect(requestSpot).not.toHaveBeenCalled();
  });
  it("POST maps ALREADY_REQUESTED to 409 and a malformed id to 404", async () => {
    vi.mocked(requestSpot).mockRejectedValue(new BookingError("ALREADY_REQUESTED"));
    expect((await POST(new Request(url, { method: "POST" }), ctx(ID))).status).toBe(409);
    expect((await POST(new Request(url, { method: "POST" }), ctx("bad"))).status).toBe(404);
  });
});
