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
