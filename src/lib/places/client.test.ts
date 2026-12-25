import { afterEach, describe, expect, it, vi } from "vitest";
import { placesClient } from "./client";

const answer = (body: unknown, status = 200) => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  return () => fetch.mock.calls[0]![0] as string;
};
afterEach(() => vi.unstubAllGlobals());

describe("placesClient", () => {
  it("searches near a point, in a session", async () => {
    const hits = [{ id: "p1", name: "Sahil Park", area: null }];
    const url = answer({ items: hits });
    const near = { lat: 40.4, lng: 49.8 };
    await expect(placesClient.search({ q: "sahil & co", near, session: "s" })).resolves.toEqual(
      hits,
    );
    expect(url()).toBe("/api/v1/places?q=sahil+%26+co&session=s&near=40.4%2C49.8");
  });
  it("gets one place, with the session that found it", async () => {
    const url = answer({ place: { id: "p1" } });
    await expect(placesClient.get("p1", "s")).resolves.toEqual({ id: "p1" });
    expect(url()).toBe("/api/v1/places/p1?session=s");
  });
  it("rejects an answer that isn't ours, and a refusal", async () => {
    answer({ items: {} });
    await expect(placesClient.search({ q: "a", near: null, session: "s" })).rejects.toThrow();
    answer({});
    await expect(placesClient.get("p1")).rejects.toThrow("Unexpected response");
    answer({ error: { code: "PLACES_OFF", message: "Off." } }, 503);
    await expect(placesClient.get("p1")).rejects.toMatchObject({ code: "PLACES_OFF" });
  });
});
