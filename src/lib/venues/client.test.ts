// src/lib/venues/client.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import { venuesClient } from "./client";

function answer(res: Response) {
  const fn = vi.fn().mockResolvedValue(res);
  vi.stubGlobal("fetch", fn);
  return fn;
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.unstubAllGlobals());

describe("venuesClient.list", () => {
  it("asks for the venues of a sport and a search, with the session cookie", async () => {
    const page = { items: [], nextCursor: null };
    const fetch = answer(json(200, page));
    const signal = new AbortController().signal;
    await expect(venuesClient.list({ sport: "football", q: "sah" }, signal)).resolves.toEqual(page);
    expect(fetch).toHaveBeenCalledWith("/api/v1/venues?sport=football&q=sah", {
      credentials: "same-origin",
      signal,
    });
  });
  it("leaves out what is not set", async () => {
    const fetch = answer(json(200, { items: [], nextCursor: null }));
    await venuesClient.list({ q: "" });
    expect(fetch.mock.calls[0]![0]).toBe("/api/v1/venues");
  });
  it("throws our error envelope", async () => {
    answer(json(400, { error: { code: "INVALID_INPUT", message: "Check your details." } }));
    const err = await venuesClient.list({}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ code: "INVALID_INPUT", status: 400 });
  });
  it("rejects when items is not a list", async () => {
    answer(new Response("<html>Sign in to the wifi</html>", { status: 200 }));
    await expect(venuesClient.list({})).rejects.toThrow("Unexpected response");
    answer(json(200, { items: {} }));
    await expect(venuesClient.list({})).rejects.toThrow("Unexpected response");
  });
});

describe("venuesClient.createProfile", () => {
  const body = { businessName: "Sahil Sports", contactPhone: "+994005550101" };
  it.each([201, 200])("posts the details and accepts %i", async (status) => {
    const fetch = answer(json(status, { venueProfile: body }));
    await expect(venuesClient.createProfile(body)).resolves.toBeUndefined();
    const [path, init] = fetch.mock.calls[0]!;
    expect(path).toBe("/api/v1/me/venue-profile");
    expect(init).toMatchObject({ method: "POST", headers: { "x-squad-csrf": "1" } });
    expect(JSON.parse(init.body)).toEqual(body);
  });
  it("throws our error envelope", async () => {
    answer(json(403, { error: { code: "WRONG_ACCOUNT_TYPE", message: "No." } }));
    await expect(venuesClient.createProfile(body)).rejects.toMatchObject({
      code: "WRONG_ACCOUNT_TYPE",
      status: 403,
    });
  });
});
