// src/app/api/v1/venues/[id]/photos/[photoId]/route.test.ts
import { beforeEach, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { VenueError } from "@/lib/venues/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/venues/photos", () => ({ readVenuePhoto: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { readVenuePhoto } from "@/lib/venues/photos";
import { GET } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const PHOTO = "0198f1b2-7c3a-7d4e-8f00-00000000000a";

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(readVenuePhoto).mockResolvedValue(new Uint8Array([1, 2]));
});

const get = (query = "", id = ID, photoId = PHOTO) =>
  GET(new Request(`http://localhost/api/v1/venues/${id}/photos/${photoId}${query}`), {
    params: Promise.resolve({ id, photoId }),
  });

it("is 401 signed out, and reads nothing", async () => {
  vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
  expect((await get()).status).toBe(401);
  expect(readVenuePhoto).not.toHaveBeenCalled();
});
it("answers with the photo, to keep for good in this browser only", async () => {
  const res = await get("?size=wide");
  expect(res.status).toBe(200);
  expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2]));
  expect(res.headers.get("content-type")).toBe("image/webp");
  expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  expect(res.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
  expect(readVenuePhoto).toHaveBeenCalledWith(ID, PHOTO, "wide");
});
it("is the page's size unless another is asked for", async () => {
  await get();
  expect(readVenuePhoto).toHaveBeenCalledWith(ID, PHOTO, "page");
});
it("is 400 for an unknown size and 404 for a malformed id", async () => {
  expect((await get("?size=huge")).status).toBe(400);
  expect((await get("", "nope")).status).toBe(404);
  expect((await get("", ID, "nope")).status).toBe(404);
  expect(readVenuePhoto).not.toHaveBeenCalled();
});
it("is 404 for a photo the venue doesn't have", async () => {
  vi.mocked(readVenuePhoto).mockRejectedValue(new VenueError("NOT_FOUND"));
  expect((await get()).status).toBe(404);
});
