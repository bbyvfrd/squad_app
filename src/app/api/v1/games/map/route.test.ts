// src/app/api/v1/games/map/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/booking/reads", () => ({ listOpenGamesOnMap: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { listOpenGamesOnMap } from "@/lib/booking/reads";
import { GET } from "./route";

const get = (query: string) => GET(new Request(`http://localhost/api/v1/games/map?${query}`));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(listOpenGamesOnMap).mockResolvedValue([]);
});

describe("GET /api/v1/games/map", () => {
  it("takes the list's filters", async () => {
    const res = await get("sport=padel&city=baku");
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [] });
    expect(listOpenGamesOnMap).toHaveBeenCalledWith("u1", { sport: "padel", city: "baku" });
  });
  it("refuses a bad filter", async () => {
    expect((await get("sport=cricket")).status).toBe(400);
    expect(listOpenGamesOnMap).not.toHaveBeenCalled();
  });
  it("is 401 without a session", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await get("")).status).toBe(401);
    expect(listOpenGamesOnMap).not.toHaveBeenCalled();
  });
});
