// src/app/api/v1/venues/[id]/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { VenueError } from "@/lib/venues/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ getVenue: vi.fn() }));
vi.mock("@/lib/venues/writes", () => ({ updateVenue: vi.fn(), removeVenue: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { getVenue } from "@/lib/venues/reads";
import { removeVenue, updateVenue } from "@/lib/venues/writes";
import { DELETE, GET, PUT } from "./route";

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

const BODY = {
  name: "Sahil Park",
  sports: ["football"],
  city: "baku",
  address: "12 Shore Street, Sabail",
  phone: "+994005550101",
  description: null,
  price: { amount: 80, unit: "hour" },
  point: null,
};
const send = (
  method: "PUT" | "DELETE",
  id: string,
  body?: unknown,
  headers: Record<string, string> = { "x-squad-csrf": "1" },
) =>
  (method === "PUT" ? PUT : DELETE)(
    new Request(`http://localhost/api/v1/venues/${id}`, {
      method,
      headers: {
        "content-type": "application/json",
        host: "localhost",
        origin: "http://localhost",
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );

describe.each([
  { method: "PUT" as const, body: BODY, write: updateVenue },
  { method: "DELETE" as const, body: undefined, write: removeVenue },
])("$method /api/v1/venues/:id", ({ method, body, write }) => {
  it("is 401 signed out", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await send(method, ID, body)).status).toBe(401);
    expect(write).not.toHaveBeenCalled();
  });
  it("is 403 without the CSRF header", async () => {
    expect((await send(method, ID, body, {})).status).toBe(403);
    expect(write).not.toHaveBeenCalled();
  });
  it("is 404 for a malformed id", async () => {
    const res = await send(method, "nope", body);
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual(GONE);
    expect(write).not.toHaveBeenCalled();
  });
  it("is 404 for a venue that is not the caller's", async () => {
    vi.mocked(write).mockRejectedValue(new VenueError("NOT_FOUND"));
    const res = await send(method, ID, body);
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual(GONE);
  });
});

it("PUT replaces the caller's listing", async () => {
  const res = await send("PUT", ID, BODY);
  expect(res.status).toBe(200);
  await expect(res.json()).resolves.toEqual({ venue: { id: ID } });
  expect(updateVenue).toHaveBeenCalledWith("u1", ID, { ...BODY, amenities: [], googlePlace: null });
});
it("PUT is 400 for a bad body", async () => {
  const res = await send("PUT", ID, { ...BODY, name: " " });
  expect(res.status).toBe(400);
  expect(updateVenue).not.toHaveBeenCalled();
});
it("DELETE removes the caller's listing and answers 204 with no body", async () => {
  const res = await send("DELETE", ID);
  expect(res.status).toBe(204);
  expect(await res.text()).toBe("");
  expect(removeVenue).toHaveBeenCalledWith("u1", ID);
});
