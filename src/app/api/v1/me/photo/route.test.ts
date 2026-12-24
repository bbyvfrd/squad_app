// src/app/api/v1/me/photo/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { PHOTO_MAX_BYTES } from "@/lib/profile/avatars";
import { ProfileError } from "@/lib/profile/errors";
import type { Profile } from "@/lib/profile/types";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/profile/photos", () => ({ setPhoto: vi.fn(), removePhoto: vi.fn() }));
vi.mock("@/lib/profile/reads", () => ({ getProfile: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { removePhoto, setPhoto } from "@/lib/profile/photos";
import { getProfile } from "@/lib/profile/reads";
import { DELETE, PUT } from "./route";

const ME = { id: "u1", email: "u@example.com" };
const profile = { name: "Leyla", hasPhoto: true } as Profile;

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.mocked(requireUser).mockResolvedValue(ME);
  vi.mocked(getProfile).mockResolvedValue(profile);
});

const send = (
  method: "PUT" | "DELETE",
  body?: Uint8Array<ArrayBuffer>,
  headers: Record<string, string> = { "x-squad-csrf": "1" },
) =>
  (method === "PUT" ? PUT : DELETE)(
    new Request("http://localhost/api/v1/me/photo?id=u2", {
      method,
      headers: { host: "localhost", origin: "http://localhost", ...headers },
      body,
    }),
  );

describe.each([
  { method: "PUT" as const, write: setPhoto },
  { method: "DELETE" as const, write: removePhoto },
])("$method /api/v1/me/photo", ({ method, write }) => {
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
  it("is the wrong account type for a venue", async () => {
    vi.mocked(write).mockRejectedValue(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    expect((await send(method, body)).status).toBe(403);
  });
});

it("PUT saves the body as the caller's photo, whatever the address says", async () => {
  const res = await send("PUT", new Uint8Array([1, 2, 3]));
  expect(res.status).toBe(200);
  await expect(res.json()).resolves.toEqual({ profile });
  const [id, bytes] = vi.mocked(setPhoto).mock.calls[0]!;
  expect([id, [...bytes]]).toEqual([ME.id, [1, 2, 3]]);
});
it("PUT takes a photo at the limit, and is 413 one byte over", async () => {
  expect((await send("PUT", new Uint8Array(PHOTO_MAX_BYTES))).status).toBe(200);
  const res = await send("PUT", new Uint8Array(PHOTO_MAX_BYTES + 1));
  expect(res.status).toBe(413);
  await expect(res.json()).resolves.toMatchObject({ error: { code: "PHOTO_TOO_LARGE" } });
  expect(setPhoto).toHaveBeenCalledTimes(1);
});
it("PUT says what to do about a file that is no photo", async () => {
  vi.mocked(setPhoto).mockRejectedValue(new ProfileError("PHOTO_INVALID"));
  const res = await send("PUT", new Uint8Array([1]));
  expect(res.status).toBe(400);
  await expect(res.json()).resolves.toMatchObject({
    error: { code: "PHOTO_INVALID", message: expect.stringContaining("JPEG") },
  });
});
it("DELETE answers 204 with no body", async () => {
  const res = await send("DELETE");
  expect(res.status).toBe(204);
  expect(removePhoto).toHaveBeenCalledExactlyOnceWith(ME.id);
});
