// src/app/api/v1/venues/[id]/photo/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { VenueError } from "@/lib/venues/errors";
import { PHOTO_MAX_BYTES } from "@/lib/venues/types";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/photos", () => ({
  readVenuePhoto: vi.fn(),
  setVenuePhoto: vi.fn(),
  removeVenuePhoto: vi.fn(),
}));

import { requireUser } from "@/lib/auth/session";
import { readVenuePhoto, removeVenuePhoto, setVenuePhoto } from "@/lib/venues/photos";
import { DELETE, GET, PUT } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const PHOTO = "0198f1b2-7c3a-7d4e-8f00-00000000000a";
const URLS = { card: "/c", page: "/p" };
const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(readVenuePhoto).mockResolvedValue({ photoId: PHOTO, bytes: new Uint8Array([1, 2]) });
  vi.mocked(setVenuePhoto).mockResolvedValue(URLS);
});

describe("GET /api/v1/venues/:id/photo", () => {
  const get = (query = "", id = ID) =>
    GET(new Request(`http://localhost/api/v1/venues/${id}/photo${query}`), params(id));

  it("is 401 signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await get()).status).toBe(401);
    expect(readVenuePhoto).not.toHaveBeenCalled();
  });
  it("answers with the photo, to keep for good in this browser only", async () => {
    const res = await get(`?v=${PHOTO}&size=card`);
    expect(res.status).toBe(200);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2]));
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(readVenuePhoto).toHaveBeenCalledWith(ID, "card");
  });
  it.each(["", "?v=older"])(
    "does not let %j be kept: it is not this photo's address",
    async (q) => {
      const res = await get(q);
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("private, no-cache");
      expect(readVenuePhoto).toHaveBeenCalledWith(ID, "page");
    },
  );
  it("is 400 for an unknown size and 404 for a malformed id", async () => {
    expect((await get("?size=huge")).status).toBe(400);
    expect((await get("", "nope")).status).toBe(404);
    expect(readVenuePhoto).not.toHaveBeenCalled();
  });
  it("is 404 without a photo", async () => {
    vi.mocked(readVenuePhoto).mockRejectedValue(new VenueError("NOT_FOUND"));
    expect((await get()).status).toBe(404);
  });
});

const send = (
  method: "PUT" | "DELETE",
  body?: Uint8Array<ArrayBuffer>,
  headers: Record<string, string> = { "x-squad-csrf": "1" },
  id = ID,
) =>
  (method === "PUT" ? PUT : DELETE)(
    new Request(`http://localhost/api/v1/venues/${id}/photo`, {
      method,
      headers: { host: "localhost", origin: "http://localhost", ...headers },
      body,
    }),
    params(id),
  );

describe.each([
  { method: "PUT" as const, write: setVenuePhoto },
  { method: "DELETE" as const, write: removeVenuePhoto },
])("$method /api/v1/venues/:id/photo", ({ method, write }) => {
  const body = method === "PUT" ? new Uint8Array([1]) : undefined;
  it("is 401 signed out", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await send(method, body)).status).toBe(401);
    expect(write).not.toHaveBeenCalled();
  });
  it("is 403 without the CSRF header", async () => {
    expect((await send(method, body, {})).status).toBe(403);
    expect(write).not.toHaveBeenCalled();
  });
  it("is 404 for a malformed id, and for a venue that is not the caller's", async () => {
    expect((await send(method, body, undefined, "nope")).status).toBe(404);
    expect(write).not.toHaveBeenCalled();
    vi.mocked(write).mockRejectedValue(new VenueError("NOT_FOUND"));
    expect((await send(method, body)).status).toBe(404);
  });
});

it("PUT saves the body as the caller's photo", async () => {
  const res = await send("PUT", new Uint8Array([1, 2, 3]));
  expect(res.status).toBe(200);
  await expect(res.json()).resolves.toEqual({ photo: URLS });
  const [owner, id, bytes] = vi.mocked(setVenuePhoto).mock.calls[0]!;
  expect([owner, id, [...bytes]]).toEqual(["u1", ID, [1, 2, 3]]);
});
it("PUT takes a photo at the limit, and is 413 one byte over", async () => {
  expect((await send("PUT", new Uint8Array(PHOTO_MAX_BYTES))).status).toBe(200);
  const res = await send("PUT", new Uint8Array(PHOTO_MAX_BYTES + 1));
  expect(res.status).toBe(413);
  await expect(res.json()).resolves.toMatchObject({ error: { code: "PHOTO_TOO_LARGE" } });
  expect(setVenuePhoto).toHaveBeenCalledTimes(1);
});
it("DELETE answers 204 with no body", async () => {
  const res = await send("DELETE");
  expect(res.status).toBe(204);
  expect(removeVenuePhoto).toHaveBeenCalledWith("u1", ID);
});
