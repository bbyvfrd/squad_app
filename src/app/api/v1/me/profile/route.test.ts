// src/app/api/v1/me/profile/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/profile/reads", () => ({ getProfile: vi.fn() }));

import { AuthError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { getProfile } from "@/lib/profile/reads";
import type { Profile } from "@/lib/profile/types";
import { GET } from "./route";

const user = { id: "u1", email: "u@example.com" };
const req = (query = "") => new Request(`http://localhost/api/v1/me/profile${query}`);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue(user);
});

describe("GET /api/v1/me/profile", () => {
  it("is 401 when signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await GET(req())).status).toBe(401);
    expect(getProfile).not.toHaveBeenCalled();
  });

  it("gives the signed-in player their own profile, whatever the address says", async () => {
    const profile = { name: "Farid", email: user.email } as Profile;
    vi.mocked(getProfile).mockResolvedValue(profile);
    const res = await GET(req("?id=u2"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ profile });
    expect(getProfile).toHaveBeenCalledExactlyOnceWith(user);
  });

  it("is the wrong account type for a venue", async () => {
    vi.mocked(getProfile).mockRejectedValue(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    const res = await GET(req());
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "WRONG_ACCOUNT_TYPE" } });
  });
});
