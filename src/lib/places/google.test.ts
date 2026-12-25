// The requests to Google and the reading of its answers. Nothing here leaves the machine.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const config = vi.hoisted(() => ({ googlePlacesKey: "server-key" as string | undefined }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/config", () => ({ config }));

import { PlaceError } from "./errors";
import { autocomplete, details } from "./google";

const SESSION = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const fetch = vi.fn<typeof globalThis.fetch>();
const answer = (body: unknown, status = 200) =>
  fetch.mockResolvedValue(new Response(JSON.stringify(body), { status }));
const asked = () => {
  const [url, init] = fetch.mock.lastCall!;
  const { body, headers, method } = init!;
  return {
    url,
    method,
    headers: headers as Record<string, string>,
    body: body && JSON.parse(body as string),
  };
};
const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

beforeEach(() => {
  vi.stubGlobal("fetch", fetch);
  fetch.mockReset();
  warn.mockClear();
  config.googlePlacesKey = "server-key";
});
afterEach(() => vi.unstubAllGlobals());

const hit = (placeId: string, main: string, secondary?: string, types: string[] = []) => ({
  placePrediction: {
    placeId,
    structuredFormat: {
      mainText: { text: main, matches: [{ endOffset: 3 }] },
      ...(secondary && { secondaryText: { text: secondary } }),
    },
    types,
  },
});

describe("autocomplete", () => {
  it("asks close to a point, in one session, and only for what is shown", async () => {
    answer({ suggestions: [hit("p1", "Sahil Park", "Baku"), hit("p2", "Sahil")] });
    const near = { lat: 40.4, lng: 49.8 };
    await expect(autocomplete({ q: "sahil", near, session: SESSION })).resolves.toEqual([
      { id: "p1", name: "Sahil Park", area: "Baku" },
      { id: "p2", name: "Sahil", area: null },
    ]);
    const { url, method, headers, body } = asked();
    expect([method, url]).toEqual(["POST", "https://places.googleapis.com/v1/places:autocomplete"]);
    expect(headers["x-goog-api-key"]).toBe("server-key");
    expect(headers["x-goog-fieldmask"]).toBe(
      "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.types",
    );
    expect(body).toMatchObject({
      input: "sahil",
      sessionToken: SESSION,
      locationBias: { circle: { center: { latitude: 40.4, longitude: 49.8 }, radius: 50_000 } },
    });
  });
  it("prefers the country without a point, and shuts nothing out", async () => {
    answer({});
    await expect(autocomplete({ q: "sahil" })).resolves.toEqual([]); // nothing found
    expect(asked().body.locationBias).toHaveProperty("rectangle");
    expect(asked().body).not.toHaveProperty("locationRestriction");
    expect(asked().body).not.toHaveProperty("includedRegionCodes");
  });
  it("leaves out whole cities and countries, and searches that are no place", async () => {
    answer({
      suggestions: [
        hit("c", "Baku", "Azerbaijan", ["locality", "political"]),
        hit("r", "Absheron", "Azerbaijan", ["administrative_area_level_1"]),
        { queryPrediction: { text: { text: "football in Baku" } } },
        hit("p", "Baku Arena", "Baku", ["stadium"]),
      ],
    });
    const found = await autocomplete({ q: "baku" });
    expect(found.map((p) => p.id)).toEqual(["p"]);
  });
});

describe("details", () => {
  const FOUND = {
    id: "p1-now",
    formattedAddress: "28 May St 15, Baku 1000, Azerbaijan",
    shortFormattedAddress: "28 May St 15, Baku",
    location: { latitude: 40.37981234, longitude: 49.8486 },
    addressComponents: [{ longText: "Baku", shortText: "Baku", types: ["locality"] }],
  };
  it("asks for the cheap fields, and ends the session", async () => {
    answer(FOUND);
    await expect(details("p1", SESSION)).resolves.toEqual({
      id: "p1-now",
      address: "28 May St 15, Baku",
      parts: [{ text: "Baku", types: ["locality"] }],
      point: { lat: 40.379812, lng: 49.8486 },
    });
    const { url, method, headers } = asked();
    expect([method, url]).toEqual([
      "GET",
      `https://places.googleapis.com/v1/places/p1?languageCode=en&sessionToken=${SESSION}`,
    ]);
    // a name or a photo here would cost more for every place opened
    expect(headers["x-goog-fieldmask"]).toBe(
      "id,formattedAddress,shortFormattedAddress,location,addressComponents",
    );
  });
  it("takes the long address when there is no short one", async () => {
    const { shortFormattedAddress: _, ...rest } = FOUND;
    answer(rest);
    expect((await details("p1")).address).toBe(FOUND.formattedAddress);
    expect(asked().url).not.toContain("sessionToken");
  });
});

describe("when Google doesn't help", () => {
  const code = async (asking: Promise<unknown>) =>
    asking.then(
      () => "answered",
      (e: unknown) => (e instanceof PlaceError ? e.code : e),
    );
  it("tells a place that is gone from all other failures", async () => {
    answer({ error: { code: 404, status: "NOT_FOUND" } }, 404);
    expect(await code(details("p1"))).toBe("NOT_FOUND");
    expect(warn).not.toHaveBeenCalled();
    answer({ error: { code: 400, status: "INVALID_ARGUMENT" } }, 400);
    expect(await code(details("p1"))).toBe("PLACES_OFF");
  });
  it("logs Google's word for it, and neither the key nor what was searched", async () => {
    answer(
      {
        error: {
          code: 403,
          status: "PERMISSION_DENIED",
          message: "The key server-key is blocked, for sahil.",
          details: [{ "@type": "ErrorInfo", reason: "API_KEY_SERVICE_BLOCKED" }],
        },
      },
      403,
    );
    expect(await code(autocomplete({ q: "sahil" }))).toBe("PLACES_OFF");
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({ event: "places_error", status: 403, reason: "API_KEY_SERVICE_BLOCKED" }),
    );
  });
  it.each([
    ["no connection", () => fetch.mockRejectedValue(new TypeError("fetch failed: server-key"))],
    ["a page that is not JSON", () => fetch.mockResolvedValue(new Response("<html>"))],
    ["an answer of another shape", () => answer({ suggestions: [{ placePrediction: {} }] })],
  ])("is off on %s", async (_, fail) => {
    fail();
    expect(await code(autocomplete({ q: "sahil" }))).toBe("PLACES_OFF");
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/server-key|sahil|html/);
  });
  it("asks nothing without a key", async () => {
    config.googlePlacesKey = undefined;
    expect(await code(autocomplete({ q: "sahil" }))).toBe("PLACES_OFF");
    expect(fetch).not.toHaveBeenCalled();
  });
});
