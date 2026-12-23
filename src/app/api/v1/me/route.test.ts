// src/app/api/v1/me/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/account", () => ({ getAccountType: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ getVenueProfile: vi.fn() }));

import { getAccountType } from "@/lib/auth/account";
import { AuthError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { getVenueProfile } from "@/lib/venues/reads";
import { GET } from "./route";

const user = { id: "u1", email: "u@example.com" };
const req = () => new Request("http://localhost/api/v1/me");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue(user);
});

describe("GET /api/v1/me", () => {
  it("is 401 when signed out", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await GET(req())).status).toBe(401);
  });

  it("gives a venue account its business details", async () => {
    const venueProfile = { businessName: "Sahil Sports", contactPhone: "+994005550101" };
    vi.mocked(getAccountType).mockResolvedValue("venue");
    vi.mocked(getVenueProfile).mockResolvedValue(venueProfile);
    const res = await GET(req());
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ user, accountType: "venue", venueProfile });
    expect(getVenueProfile).toHaveBeenCalledWith("u1");
  });

  it.each(["player", null] as const)("has no business details for %s", async (accountType) => {
    vi.mocked(getAccountType).mockResolvedValue(accountType);
    const res = await GET(req());
    await expect(res.json()).resolves.toEqual({ user, accountType, venueProfile: null });
  });
});
