// src/app/api/v1/cities/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ listCities: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { listCities } from "@/lib/venues/reads";
import { GET } from "./route";

const req = () => new Request("http://localhost/api/v1/cities");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("GET /api/v1/cities", () => {
  it("is 401 signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await GET(req())).status).toBe(401);
    expect(listCities).not.toHaveBeenCalled();
  });
  it("returns the cities as items", async () => {
    const baku = { key: "baku", name: "Baku", center: { lat: 40.4093, lng: 49.8671 } };
    vi.mocked(listCities).mockResolvedValue([baku]);
    const res = await GET(req());
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [baku] });
  });
});
