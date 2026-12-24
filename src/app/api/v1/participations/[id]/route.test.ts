// src/app/api/v1/participations/[id]/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { BookingError } from "@/lib/booking/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/booking/participations", () => ({
  actOnParticipation: vi.fn(),
  markChangeSeen: vi.fn(),
}));

import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { actOnParticipation, markChangeSeen } from "@/lib/booking/participations";
import { PATCH } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const ctx = { params: Promise.resolve({ id: ID }) };
const patch = (body: unknown) =>
  new Request(`http://localhost/api/v1/participations/${ID}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("PATCH /api/v1/participations/:id", () => {
  it("applies the action", async () => {
    vi.mocked(actOnParticipation).mockResolvedValue({
      id: ID,
      status: "approved",
      cancelledBy: null,
    });
    const res = await PATCH(patch({ action: "approve" }), ctx);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      participation: { id: ID, status: "approved", cancelledBy: null },
    });
    expect(actOnParticipation).toHaveBeenCalledWith("u1", ID, "approve");
  });
  it("marks a change as seen, by the change", async () => {
    const at = "2026-05-01T08:00:00.000Z";
    vi.mocked(markChangeSeen).mockResolvedValue({ id: ID, status: "approved", cancelledBy: null });
    expect((await PATCH(patch({ action: "seen", changedAt: at }), ctx)).status).toBe(200);
    expect(markChangeSeen).toHaveBeenCalledWith("u1", ID, at);
    expect((await PATCH(patch({ action: "seen" }), ctx)).status).toBe(400);
    expect(actOnParticipation).not.toHaveBeenCalled();
  });
  it("hands the CSRF gate the request and its real context", async () => {
    vi.mocked(actOnParticipation).mockResolvedValue({
      id: ID,
      status: "approved",
      cancelledBy: null,
    });
    const req = patch({ action: "approve" });
    await PATCH(req, ctx);
    expect(assertBrowserMutation).toHaveBeenCalledWith(req, {
      bearerVerified: false,
      hasAuthCookie: false,
    });
  });
  it("rejects unknown actions, maps GAME_FULL, and runs CSRF first", async () => {
    expect((await PATCH(patch({ action: "join" }), ctx)).status).toBe(400);
    vi.mocked(actOnParticipation).mockRejectedValue(new BookingError("GAME_FULL"));
    expect((await PATCH(patch({ action: "approve" }), ctx)).status).toBe(409);
    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    vi.mocked(actOnParticipation).mockClear();
    expect((await PATCH(patch({ action: "approve" }), ctx)).status).toBe(403);
    expect(actOnParticipation).not.toHaveBeenCalled();
  });
});
