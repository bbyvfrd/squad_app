// src/app/api/v1/me/venues/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ listMyVenues: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { listMyVenues } from "@/lib/venues/reads";
import { GET } from "./route";

const get = () => GET(new Request("http://localhost/api/v1/me/venues"));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("GET /api/v1/me/venues", () => {
  it("lists the caller's venues", async () => {
    vi.mocked(listMyVenues).mockResolvedValue([{ id: "v1" }] as never);
    const res = await get();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [{ id: "v1" }] });
    expect(listMyVenues).toHaveBeenCalledWith("u1");
  });
  it("is 401 signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await get()).status).toBe(401);
    expect(listMyVenues).not.toHaveBeenCalled();
  });
  it("is 403 for a player", async () => {
    vi.mocked(listMyVenues).mockRejectedValue(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    expect((await get()).status).toBe(403);
  });
});
