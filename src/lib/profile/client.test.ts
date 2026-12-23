// src/lib/profile/client.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import { profileClient } from "./client";

const answer = (status: number, body: unknown) => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

describe("profileClient.update", () => {
  it("sends the change with the CSRF header", async () => {
    const fetch = answer(200, { profile: { name: "Leyla" } });
    await profileClient.update({ name: "Leyla", city: "" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/v1/me/profile");
    expect(init).toMatchObject({ method: "PATCH", headers: { "x-squad-csrf": "1" } });
    expect(JSON.parse(init.body)).toEqual({ name: "Leyla", city: "" });
  });
  it("throws our error envelope", async () => {
    answer(400, { error: { code: "INVALID_INPUT", message: "Check your details." } });
    const err = await profileClient.update({ name: "" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ code: "INVALID_INPUT", status: 400 });
  });
});
