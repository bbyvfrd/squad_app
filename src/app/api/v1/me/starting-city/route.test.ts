// src/app/api/v1/me/starting-city/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/booking/reads", () => ({ getStartingCity: vi.fn() }));

import { AuthError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { getStartingCity } from "@/lib/booking/reads";
import { GET } from "./route";

const req = () => new Request("http://localhost/api/v1/me/starting-city");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("GET /api/v1/me/starting-city", () => {
  it("is 401 when signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await GET(req())).status).toBe(401);
    expect(getStartingCity).not.toHaveBeenCalled();
  });

  it.each([{ key: "ganja", name: "Ganja" }, null])("gives the caller's own: %j", async (city) => {
    vi.mocked(getStartingCity).mockResolvedValue(city);
    const res = await GET(req());
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ city });
    expect(getStartingCity).toHaveBeenCalledExactlyOnceWith("u1");
  });
});
