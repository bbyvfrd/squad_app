// src/app/api/v1/venues/[id]/photos/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { VenueError } from "@/lib/venues/errors";
import { PHOTO_MAX_BYTES } from "@/lib/venues/types";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/photos", () => ({ addVenuePhoto: vi.fn(), arrangeVenuePhotos: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { addVenuePhoto, arrangeVenuePhotos } from "@/lib/venues/photos";
import { POST, PUT } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const KEY = "0198f1b2-7c3a-7d4e-8f00-00000000000a";
const PHOTO = { id: KEY, card: "/c", wide: "/w", page: "/p" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(addVenuePhoto).mockResolvedValue({ photo: PHOTO, existing: false });
  vi.mocked(arrangeVenuePhotos).mockResolvedValue([PHOTO]);
});

const send = (
  method: "POST" | "PUT",
  body: Uint8Array<ArrayBuffer> | string,
  headers: Record<string, string> = {},
  id = ID,
) =>
  (method === "POST" ? POST : PUT)(
    new Request(`http://localhost/api/v1/venues/${id}/photos`, {
      method,
      headers: { host: "localhost", origin: "http://localhost", "x-squad-csrf": "1", ...headers },
      body,
    }),
    { params: Promise.resolve({ id }) },
  );

describe.each([
  { method: "POST" as const, write: addVenuePhoto, body: new Uint8Array([1]) },
  { method: "PUT" as const, write: arrangeVenuePhotos, body: JSON.stringify({ ids: [KEY] }) },
])("$method /api/v1/venues/:id/photos", ({ method, write, body }) => {
  it("is 401 signed out", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await send(method, body)).status).toBe(401);
    expect(write).not.toHaveBeenCalled();
  });
  it("is 403 without the CSRF header", async () => {
    expect((await send(method, body, { "x-squad-csrf": "" })).status).toBe(403);
    expect(write).not.toHaveBeenCalled();
  });
  it("is 404 for a malformed id, and for a venue that is not the caller's", async () => {
    expect((await send(method, body, {}, "nope")).status).toBe(404);
    expect(write).not.toHaveBeenCalled();
    vi.mocked(write).mockRejectedValue(new VenueError("NOT_FOUND"));
    expect((await send(method, body)).status).toBe(404);
  });
});

describe("adding a photo", () => {
  it("is 201 with the photo, and 200 when the key was used before", async () => {
    const res = await send("POST", new Uint8Array([1, 2, 3]));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ photo: PHOTO });
    const [owner, id, bytes, key] = vi.mocked(addVenuePhoto).mock.calls[0]!;
    expect([owner, id, [...bytes], key]).toEqual(["u1", ID, [1, 2, 3], undefined]);
    vi.mocked(addVenuePhoto).mockResolvedValue({ photo: PHOTO, existing: true });
    const again = await send("POST", new Uint8Array([1]), { "idempotency-key": KEY });
    expect(again.status).toBe(200);
    expect(vi.mocked(addVenuePhoto).mock.calls[1]![3]).toBe(KEY);
  });
  it("is 400 for a key that is not a UUID: it becomes a file name", async () => {
    const res = await send("POST", new Uint8Array([1]), { "idempotency-key": "../other" });
    expect(res.status).toBe(400);
    expect(addVenuePhoto).not.toHaveBeenCalled();
  });
  it("takes one at the limit, and is 413 one byte over", async () => {
    expect((await send("POST", new Uint8Array(PHOTO_MAX_BYTES))).status).toBe(201);
    const res = await send("POST", new Uint8Array(PHOTO_MAX_BYTES + 1));
    expect(res.status).toBe(413);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "PHOTO_TOO_LARGE" } });
    expect(addVenuePhoto).toHaveBeenCalledTimes(1);
  });
  it("is 409 when the venue has all it can have", async () => {
    vi.mocked(addVenuePhoto).mockRejectedValue(new VenueError("PHOTO_LIMIT"));
    expect((await send("POST", new Uint8Array([1]))).status).toBe(409);
  });
});

describe("arranging the photos", () => {
  it("answers with the ones that are left", async () => {
    const res = await send("PUT", JSON.stringify({ ids: [KEY] }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ photos: [PHOTO] });
    expect(arrangeVenuePhotos).toHaveBeenCalledWith("u1", ID, [KEY]);
  });
  it.each(["", "[]", "{}", '{"ids":["nope"]}', JSON.stringify({ ids: [KEY, KEY] })])(
    "is 400 for %j, and deletes nothing",
    async (body) => {
      expect((await send("PUT", body)).status).toBe(400);
      expect(arrangeVenuePhotos).not.toHaveBeenCalled();
    },
  );
});
