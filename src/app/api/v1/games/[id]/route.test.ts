// src/app/api/v1/games/[id]/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { BookingError } from "@/lib/booking/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/booking/games", () => ({ cancelGame: vi.fn(), updateGame: vi.fn() }));
vi.mock("@/lib/booking/reads", () => ({ getGameDetail: vi.fn() }));

import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { cancelGame, updateGame } from "@/lib/booking/games";
import { getGameDetail } from "@/lib/booking/reads";
import { GET, PATCH } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const patch = (body: unknown) =>
  new Request(`http://localhost/api/v1/games/${ID}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", "x-squad-csrf": "1" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("GET /api/v1/games/:id", () => {
  it("returns the detail for the viewer", async () => {
    vi.mocked(getGameDetail).mockResolvedValue({ id: ID } as never);
    const res = await GET(new Request(`http://localhost/api/v1/games/${ID}`), ctx(ID));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ game: { id: ID } });
    expect(getGameDetail).toHaveBeenCalledWith("u1", ID);
  });
  it("is 404 for a malformed id without touching the database", async () => {
    const res = await GET(new Request("http://localhost/api/v1/games/nope"), ctx("nope"));
    expect(res.status).toBe(404);
    expect(getGameDetail).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/v1/games/:id", () => {
  it("cancels the game", async () => {
    const res = await PATCH(patch({ action: "cancel" }), ctx(ID));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ game: { id: ID, status: "cancelled" } });
    expect(cancelGame).toHaveBeenCalledWith("u1", ID);
  });
  it("runs the CSRF gate with the request context before cancelling", async () => {
    const req = patch({ action: "cancel" });
    await PATCH(req, ctx(ID));
    expect(assertBrowserMutation).toHaveBeenCalledWith(req, {
      bearerVerified: false,
      hasAuthCookie: false,
    });
    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    vi.mocked(cancelGame).mockClear();
    expect((await PATCH(patch({ action: "cancel" }), ctx(ID))).status).toBe(403);
    expect(cancelGame).not.toHaveBeenCalled();
  });
  it("edits only the fields it was sent", async () => {
    const res = await PATCH(patch({ action: "edit", capacity: 12, notes: "" }), ctx(ID));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ game: { id: ID } });
    expect(updateGame).toHaveBeenCalledWith("u1", ID, { capacity: 12, notes: null });
    expect(cancelGame).not.toHaveBeenCalled();
  });
  it("refuses a change of sport instead of ignoring it", async () => {
    expect((await PATCH(patch({ action: "edit", sport: "tennis" }), ctx(ID))).status).toBe(400);
    expect(updateGame).not.toHaveBeenCalled();
  });
  it("rejects any other action and maps FORBIDDEN", async () => {
    expect((await PATCH(patch({ action: "delete" }), ctx(ID))).status).toBe(400);
    vi.mocked(cancelGame).mockRejectedValue(new BookingError("FORBIDDEN"));
    expect((await PATCH(patch({ action: "cancel" }), ctx(ID))).status).toBe(403);
  });
});
