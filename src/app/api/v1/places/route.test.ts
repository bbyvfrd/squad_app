// src/app/api/v1/places/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { PlaceError } from "@/lib/places/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/places/places", () => ({ searchPlaces: vi.fn(), getPlace: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { getPlace, searchPlaces } from "@/lib/places/places";
import { GET as GET_ONE } from "./[id]/route";
import { GET } from "./route";

const SESSION = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const request = (path: string) => new Request(`http://localhost/api/v1/places${path}`);
const search = (query: string) => GET(request(query));
const one = (id: string, query = "") =>
  GET_ONE(request(`/${id}${query}`), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

it("is 401 signed out, and asks Google nothing", async () => {
  vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
  expect((await search("?q=sahil")).status).toBe(401);
  expect((await one("p1")).status).toBe(401);
  expect(searchPlaces).not.toHaveBeenCalled();
  expect(getPlace).not.toHaveBeenCalled();
});

it.each([
  [new PlaceError("PLACES_OFF"), 503, "PLACES_OFF"],
  [new AuthError("RATE_LIMITED", 429), 429, "RATE_LIMITED"],
])("answers %s with a code the app can read", async (error, status, code) => {
  vi.mocked(searchPlaces).mockRejectedValue(error);
  vi.mocked(getPlace).mockRejectedValue(error);
  for (const res of [await search("?q=sahil"), await one("p1")]) {
    expect(res.status).toBe(status);
    await expect(res.json()).resolves.toMatchObject({ error: { code } });
  }
});

describe("GET /api/v1/places", () => {
  it("hands on the search, and what was found", async () => {
    const items = [{ id: "p1", name: "Sahil Park", area: "Baku" }];
    vi.mocked(searchPlaces).mockResolvedValue(items);
    const res = await search(`?q=%20sahil%20&near=40.4,49.8&session=${SESSION}`);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items });
    expect(searchPlaces).toHaveBeenCalledWith("u1", {
      q: "sahil",
      near: { lat: 40.4, lng: 49.8 },
      session: SESSION,
    });
  });
  it.each(["", "?q=sa", "?q=sahil&near=baku", "?q=sahil&session=1"])(
    "is 400 for %j",
    async (query) => {
      expect((await search(query)).status).toBe(400);
      expect(searchPlaces).not.toHaveBeenCalled();
    },
  );
});

describe("GET /api/v1/places/:id", () => {
  it("answers with the place", async () => {
    const place = { id: "p1", address: null, point: { lat: 40.4, lng: 49.8 }, city: null };
    vi.mocked(getPlace).mockResolvedValue(place);
    const res = await one("p1", `?session=${SESSION}`);
    await expect(res.json()).resolves.toEqual({ place });
    expect(getPlace).toHaveBeenCalledWith("u1", "p1", SESSION);
  });
  it("is 404 for an id that can't be Google's, and for one it has no more", async () => {
    expect((await one("a/b")).status).toBe(404);
    expect(getPlace).not.toHaveBeenCalled();
    vi.mocked(getPlace).mockRejectedValue(new PlaceError("NOT_FOUND"));
    expect((await one("p1")).status).toBe(404);
  });
});
