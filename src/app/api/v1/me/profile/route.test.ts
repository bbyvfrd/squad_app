// src/app/api/v1/me/profile/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/profile/reads", () => ({ getProfile: vi.fn() }));
vi.mock("@/lib/profile/writes", () => ({ updateProfile: vi.fn() }));

import { assertBrowserMutation } from "@/lib/auth/csrf";
import { AuthError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { getProfile } from "@/lib/profile/reads";
import type { Profile } from "@/lib/profile/types";
import { updateProfile } from "@/lib/profile/writes";
import { GET, PATCH } from "./route";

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

describe("PATCH /api/v1/me/profile", () => {
  const profile = { name: "New Name", email: user.email } as Profile;
  const patch = (body: unknown) =>
    new Request("http://localhost/api/v1/me/profile", {
      method: "PATCH",
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  beforeEach(() => {
    vi.mocked(getProfile).mockResolvedValue(profile);
  });

  it("changes what is sent on the signed-in account, and answers with the profile", async () => {
    const res = await PATCH(patch({ name: " New Name ", id: "u2" }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ profile });
    expect(updateProfile).toHaveBeenCalledExactlyOnceWith("u1", { name: "New Name" });
  });

  it("tells an empty city from one that wasn't sent", async () => {
    await PATCH(patch({ city: "" }));
    expect(updateProfile).toHaveBeenLastCalledWith("u1", { city: null });
    await PATCH(patch({ name: "New Name", city: "ganja" }));
    expect(updateProfile).toHaveBeenLastCalledWith("u1", { name: "New Name", city: "ganja" });
  });

  it("is 400 for an empty change, a bad name or no JSON, and saves nothing", async () => {
    for (const body of [{}, { name: "  " }, { name: "", city: "ganja" }, { city: 7 }, "{"]) {
      const res = await PATCH(patch(body));
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toMatchObject({ error: { code: "INVALID_INPUT" } });
    }
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it("is 400 for a city that doesn't exist, and 403 for a venue account", async () => {
    vi.mocked(updateProfile).mockRejectedValueOnce(new BookingError("INVALID_INPUT"));
    expect((await PATCH(patch({ city: "atlantis" }))).status).toBe(400);
    vi.mocked(updateProfile).mockRejectedValueOnce(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    const res = await PATCH(patch({ city: "ganja" }));
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "WRONG_ACCOUNT_TYPE" } });
  });

  it("is 401 when signed out, and stops at the CSRF gate", async () => {
    vi.mocked(requireUser).mockRejectedValueOnce(new AuthError("UNAUTHORIZED", 401));
    expect((await PATCH(patch({ name: "New Name" }))).status).toBe(401);

    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    const req = patch({ name: "New Name" });
    expect((await PATCH(req)).status).toBe(403);
    expect(assertBrowserMutation).toHaveBeenCalledWith(req, {
      bearerVerified: false,
      hasAuthCookie: false,
    });
    expect(updateProfile).not.toHaveBeenCalled();
  });
});
