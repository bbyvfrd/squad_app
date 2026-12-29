// src/app/api/v1/venues/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { VenueError } from "@/lib/venues/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ listVenues: vi.fn(), countVenues: vi.fn() }));
vi.mock("@/lib/venues/writes", () => ({ createVenue: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { countVenues, listVenues } from "@/lib/venues/reads";
import { createVenue } from "@/lib/venues/writes";
import { GET as COUNT } from "./count/route";
import { GET, POST } from "./route";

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
    const res = await get("?sport=padel&city=baku&q=%20sahil%20&cursor=abc&limit=5");
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [], nextCursor: "next" });
    expect(listVenues).toHaveBeenCalledWith({
      sport: "padel",
      city: "baku",
      q: "sahil",
      cursor: "abc",
      limit: 5,
    });
  });
  it.each([
    "?sport=cricket",
    `?q=${"a".repeat(81)}`,
    "?q=%00",
    "?sort=",
    "?sort=cheapest",
    "?limit=0",
    "?limit=21",
    "?limit=1e1",
  ])("is 400 for %s", async (query) => {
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

describe("GET /api/v1/venues/count", () => {
  const url = (query: string) => new Request(`http://localhost/api/v1/venues?${query}`);
  beforeEach(() => {
    vi.mocked(countVenues).mockResolvedValue(7);
  });

  it("takes the filters the list takes, and answers with the total", async () => {
    const query = "sport=padel&city=baku&q=%20sahil%20&unit=hour&maxPrice=40&games=1";
    const asked = {
      sport: "padel",
      city: "baku",
      q: "sahil",
      unit: "hour",
      maxPrice: 40,
      games: true,
    };
    const res = await COUNT(url(query));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ total: 7 });
    expect(countVenues).toHaveBeenCalledWith(asked);
    await GET(url(`${query}&sort=price`));
    expect(listVenues).toHaveBeenCalledWith({ ...asked, sort: "price" });
  });
  it("takes the top of the slider as any price, in both", async () => {
    await COUNT(url("unit=visit&maxPrice=150"));
    await GET(url("unit=visit&maxPrice=150"));
    expect(countVenues).toHaveBeenCalledWith({ unit: "visit" });
    expect(listVenues).toHaveBeenCalledWith({ unit: "visit" });
  });
  it.each([
    "sport=cricket",
    "unit=",
    "unit=day",
    "maxPrice=40", // an hour or a visit?
    "unit=hour&maxPrice=",
    "unit=hour&maxPrice=0",
    "unit=hour&maxPrice=42",
    "unit=hour&maxPrice=155",
    "unit=hour&maxPrice=040",
    "unit=hour&maxPrice=4e1",
    "unit=hour&maxPrice=-5",
    "games=",
    "games=0",
    "games=true",
  ])("refuses %s, and so does the list", async (query) => {
    for (const res of [await COUNT(url(query)), await GET(url(query))]) {
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toEqual(INVALID);
    }
    expect(countVenues).not.toHaveBeenCalled();
    expect(listVenues).not.toHaveBeenCalled();
  });
  it("is 401 signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await COUNT(url(""))).status).toBe(401);
    expect(countVenues).not.toHaveBeenCalled();
  });
});

describe("POST /api/v1/venues", () => {
  const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
  const KEY = "0198f1b2-7c3a-7d4e-8f00-00000000beef";
  const BODY = {
    name: " Sahil Park ",
    sports: ["running", "football"],
    city: "baku",
    address: "12 Shore Street, Sabail",
    phone: "+994 (00) 555-01-01",
  };
  const SAVED = {
    ...BODY,
    name: "Sahil Park",
    sports: ["football", "running"],
    phone: "+994005550101",
    amenities: [],
    description: null,
    price: null,
    point: null,
    googlePlace: null,
  };
  const post = (body: unknown, headers: Record<string, string> = { "x-squad-csrf": "1" }) =>
    POST(
      new Request("http://localhost/api/v1/venues", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost",
          origin: "http://localhost",
          ...headers,
        },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );

  beforeEach(() => {
    vi.mocked(createVenue).mockResolvedValue({ id: ID, existing: false });
  });

  it("creates the cleaned listing for the signed-in owner and answers 201", async () => {
    const res = await post(BODY);
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ venue: { id: ID } });
    expect(createVenue).toHaveBeenCalledWith("u1", SAVED, undefined);
  });
  it("passes the key on, and answers 200 for a replay", async () => {
    vi.mocked(createVenue).mockResolvedValue({ id: KEY, existing: true });
    const res = await post(BODY, { "x-squad-csrf": "1", "idempotency-key": KEY });
    expect(res.status).toBe(200);
    expect(createVenue).toHaveBeenCalledWith("u1", SAVED, KEY);
  });
  it("is 401 signed out", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await post(BODY)).status).toBe(401);
    expect(createVenue).not.toHaveBeenCalled();
  });
  it("is 403 without the CSRF header", async () => {
    const res = await post(BODY, {});
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "CSRF" } });
    expect(createVenue).not.toHaveBeenCalled();
  });
  it.each([{ ...BODY, sports: [] }, { ...BODY, price: { amount: 12.5, unit: "hour" } }, "nope"])(
    "is 400 for %j",
    async (body) => {
      const res = await post(body);
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toEqual(INVALID);
      expect(createVenue).not.toHaveBeenCalled();
    },
  );
  it("is 400 for a key that is not a UUID", async () => {
    const res = await post(BODY, { "x-squad-csrf": "1", "idempotency-key": "abc" });
    expect(res.status).toBe(400);
    expect(createVenue).not.toHaveBeenCalled();
  });
  it("is 409 at the limit", async () => {
    vi.mocked(createVenue).mockRejectedValue(new VenueError("VENUE_LIMIT"));
    const res = await post(BODY);
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({
      error: { code: "VENUE_LIMIT", message: "You can list up to 10 venues." },
    });
  });
  it("is 403 for a player", async () => {
    vi.mocked(createVenue).mockRejectedValue(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    expect((await post(BODY)).status).toBe(403);
  });
});
