// src/app/api/v1/me/venue-profile/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ getVenueProfile: vi.fn() }));
vi.mock("@/lib/venues/writes", () => ({ createVenueProfile: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { getVenueProfile } from "@/lib/venues/reads";
import { createVenueProfile } from "@/lib/venues/writes";
import { POST } from "./route";

const ROUTE = "http://localhost/api/v1/me/venue-profile";
const BODY = { businessName: " Sahil Sports ", contactPhone: "+994 (00) 555-01-01" };
const SAVED = { businessName: "Sahil Sports", contactPhone: "+994005550101" };

// The real CSRF gate runs: this is what our own pages send.
const post = (body: unknown, headers: Record<string, string> = { "x-squad-csrf": "1" }) =>
  new Request(ROUTE, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      host: "localhost",
      origin: "http://localhost",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(createVenueProfile).mockResolvedValue({ existing: false });
  vi.mocked(getVenueProfile).mockResolvedValue(SAVED);
});

describe("POST /api/v1/me/venue-profile", () => {
  it("saves the cleaned details for the signed-in user and answers 201", async () => {
    const res = await POST(post(BODY));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ venueProfile: SAVED });
    expect(createVenueProfile).toHaveBeenCalledWith("u1", SAVED);
  });
  it("answers 200 with the stored details when setup was done before", async () => {
    vi.mocked(createVenueProfile).mockResolvedValue({ existing: true });
    const res = await POST(post({ businessName: "Another Name", contactPhone: "1234" }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ venueProfile: SAVED });
    expect(getVenueProfile).toHaveBeenCalledWith("u1");
  });
  it("is 401 when signed out", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await POST(post(BODY))).status).toBe(401);
    expect(createVenueProfile).not.toHaveBeenCalled();
  });
  it("is 403 without the CSRF header", async () => {
    const res = await POST(post(BODY, {}));
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "CSRF" } });
    expect(createVenueProfile).not.toHaveBeenCalled();
  });
  it("is 403 for a player", async () => {
    vi.mocked(createVenueProfile).mockRejectedValue(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    const res = await POST(post(BODY));
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({
      error: { code: "WRONG_ACCOUNT_TYPE", message: "This account can't do that." },
    });
  });
  it.each([{ ...BODY, businessName: " " }, { ...BODY, contactPhone: "abc" }, {}, "not json"])(
    "is 400 for %j",
    async (body) => {
      const res = await POST(post(body));
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toMatchObject({ error: { code: "INVALID_INPUT" } });
      expect(createVenueProfile).not.toHaveBeenCalled();
    },
  );
});
