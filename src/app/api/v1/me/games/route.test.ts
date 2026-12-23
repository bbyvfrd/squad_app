// src/app/api/v1/me/games/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/booking/reads", () => ({ listMyGames: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { listMyGames } from "@/lib/booking/reads";
import { GET } from "./route";

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("GET /api/v1/me/games", () => {
  it("lists the viewer's games by role and time", async () => {
    vi.mocked(listMyGames).mockResolvedValue([]);
    const res = await GET(
      new Request("http://localhost/api/v1/me/games?role=hosting&when=upcoming"),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [] });
    expect(listMyGames).toHaveBeenCalledWith("u1", { role: "hosting", when: "upcoming" });
  });
  it("is 400 without a valid role", async () => {
    expect((await GET(new Request("http://localhost/api/v1/me/games?when=past"))).status).toBe(400);
  });
});
