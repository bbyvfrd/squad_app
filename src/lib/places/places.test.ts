import { beforeEach, describe, expect, it, vi } from "vitest";

const config = vi.hoisted(
  () => ({}) as { googlePlacesKey?: string; googleMapsBrowserKey?: string },
);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/config", () => ({ config }));
vi.mock("@/lib/auth/limits", () => ({ takeAttempt: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ listCities: vi.fn() }));
vi.mock("./google", () => ({ autocomplete: vi.fn(), details: vi.fn() }));

import { AuthError } from "@/lib/auth/errors";
import { takeAttempt } from "@/lib/auth/limits";
import { listCities } from "@/lib/venues/reads";
import { autocomplete, details } from "./google";
import { getPlace, searchPlaces } from "./places";
import { mapsSetup } from "./setup";

beforeEach(() => {
  vi.resetAllMocks();
  config.googlePlacesKey = "server-key";
  config.googleMapsBrowserKey = "browser-key";
  vi.mocked(autocomplete).mockResolvedValue([]);
  vi.mocked(listCities).mockResolvedValue([{ key: "baku", name: "Baku", center: null }]);
});

it("needs both keys: Google's places may not be shown on another map", async () => {
  expect(mapsSetup()).toEqual({ googleKey: "browser-key", search: true });
  config.googleMapsBrowserKey = undefined;
  expect(mapsSetup()).toEqual({ googleKey: null, search: false });
  await expect(searchPlaces("u1", { q: "sahil" })).rejects.toMatchObject({ code: "PLACES_OFF" });
  await expect(getPlace("u1", "p1")).rejects.toMatchObject({ code: "PLACES_OFF" });
  config.googleMapsBrowserKey = "browser-key";
  config.googlePlacesKey = undefined;
  expect(mapsSetup()).toEqual({ googleKey: "browser-key", search: false });
  expect(takeAttempt).not.toHaveBeenCalled();
});

it("counts each question before it is asked", async () => {
  await searchPlaces("u1", { q: "sahil" });
  expect(takeAttempt).toHaveBeenCalledWith("placeSearch", "u1");
  vi.mocked(takeAttempt).mockRejectedValue(new AuthError("RATE_LIMITED", 429));
  await expect(searchPlaces("u1", { q: "sahil" })).rejects.toMatchObject({ code: "RATE_LIMITED" });
  await expect(getPlace("u1", "p1")).rejects.toMatchObject({ code: "RATE_LIMITED" });
  expect(autocomplete).toHaveBeenCalledTimes(1);
  expect(details).not.toHaveBeenCalled();
});

describe("getPlace", () => {
  it("gives the street, the spot and our city", async () => {
    const point = { lat: 40.38, lng: 49.85 };
    vi.mocked(details).mockResolvedValue({
      id: "p1-now",
      address: "28 May St 15, Baku",
      parts: [{ text: "Baku", types: ["locality"] }],
      point,
    });
    await expect(getPlace("u1", "p1", "session")).resolves.toEqual({
      id: "p1-now",
      address: "28 May St 15",
      point,
      city: { key: "baku", name: "Baku" },
    });
    expect(details).toHaveBeenCalledWith("p1", "session");
    expect(takeAttempt).toHaveBeenCalledWith("placeDetails", "u1");
  });
});
