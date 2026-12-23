// src/app/api/v1/venues/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { VenueError } from "@/lib/venues/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ listVenues: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { listVenues } from "@/lib/venues/reads";
import { GET } from "./route";

const get = (query = "") => GET(new Request(`http://localhost/api/v1/venues${query}`));
const INVALID = {
  error: { code: "INVALID_INPUT", message: "Check your details and try again." },
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(listVenues).mockResolvedValue({ items: [], nextCursor: null });
});

describe("GET /api/v1/venues", () => {
  it("is 401 signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await get()).status).toBe(401);
    expect(listVenues).not.toHaveBeenCalled();
  });
  it("passes the filters, the search and the cursor on, and returns the page", async () => {
    vi.mocked(listVenues).mockResolvedValue({ items: [], nextCursor: "next" });
    const res = await get("?sport=padel&city=baku&q=%20sahil%20&cursor=abc");
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [], nextCursor: "next" });
    expect(listVenues).toHaveBeenCalledWith({
      sport: "padel",
      city: "baku",
      q: "sahil",
      cursor: "abc",
    });
  });
  it.each(["?sport=cricket", `?q=${"a".repeat(81)}`, "?q=%00"])("is 400 for %s", async (query) => {
    const res = await get(query);
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual(INVALID);
    expect(listVenues).not.toHaveBeenCalled();
  });
  it("is 400 for a broken cursor", async () => {
    vi.mocked(listVenues).mockRejectedValue(new VenueError("INVALID_INPUT"));
    const res = await get("?cursor=garbage");
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual(INVALID);
  });
});
