// src/app/api/v1/venues/[id]/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { VenueError } from "@/lib/venues/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ getVenue: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { getVenue } from "@/lib/venues/reads";
import { GET } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const get = (id: string) =>
  GET(new Request(`http://localhost/api/v1/venues/${id}`), { params: Promise.resolve({ id }) });
const GONE = { error: { code: "NOT_FOUND", message: "This venue is not available." } };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("GET /api/v1/venues/:id", () => {
  it("is 401 signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await get(ID)).status).toBe(401);
    expect(getVenue).not.toHaveBeenCalled();
  });
  it("returns the venue", async () => {
    vi.mocked(getVenue).mockResolvedValue({ id: ID } as never);
    const res = await get(ID);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ venue: { id: ID } });
    expect(getVenue).toHaveBeenCalledWith(ID);
  });
  it("is a venue's 404 for a malformed id, without touching the database", async () => {
    const res = await get("nope");
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual(GONE);
    expect(getVenue).not.toHaveBeenCalled();
  });
  it("is the same 404 for a removed venue", async () => {
    vi.mocked(getVenue).mockRejectedValue(new VenueError("NOT_FOUND"));
    const res = await get(ID);
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual(GONE);
  });
});
