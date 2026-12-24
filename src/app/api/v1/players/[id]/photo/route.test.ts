// src/app/api/v1/players/[id]/photo/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { ProfileError } from "@/lib/profile/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/profile/photos", () => ({ readPhoto: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { readPhoto } from "@/lib/profile/photos";
import { GET } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const PHOTO = "0198f1b2-7c3a-7d4e-8f00-00000000000a";
const get = (query = "", id = ID) =>
  GET(new Request(`http://localhost/api/v1/players/${id}/photo${query}`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(readPhoto).mockResolvedValue({ photoId: PHOTO, bytes: new Uint8Array([1, 2]) });
});

describe("GET /api/v1/players/:id/photo", () => {
  it("is 401 signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await get()).status).toBe(401);
    expect(readPhoto).not.toHaveBeenCalled();
  });
  it("answers with the photo, to keep for good in this browser only", async () => {
    const res = await get(`?v=${PHOTO}&size=large`);
    expect(res.status).toBe(200);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2]));
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(readPhoto).toHaveBeenCalledWith(ID, "large");
  });
  it.each(["", "?v=older"])("does not let %j be kept: it is not this photo's", async (query) => {
    const res = await get(query);
    expect(res.headers.get("cache-control")).toBe("private, no-cache");
    expect(readPhoto).toHaveBeenCalledWith(ID, "small");
  });
  it("is 400 for an unknown size and 404 for a malformed id", async () => {
    expect((await get("?size=huge")).status).toBe(400);
    expect((await get("", "nope")).status).toBe(404);
    expect(readPhoto).not.toHaveBeenCalled();
  });
  it("is 404 without a photo", async () => {
    vi.mocked(readPhoto).mockRejectedValue(new ProfileError("NOT_FOUND"));
    expect((await get()).status).toBe(404);
  });
});
