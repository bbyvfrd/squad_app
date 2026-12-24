// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { locate, LOCATION_OFF, NOT_FOUND } from "./locate";

const answer = (getCurrentPosition: Geolocation["getCurrentPosition"]) =>
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
const refuse = (code: number) =>
  answer((_, fail) => fail?.({ code, PERMISSION_DENIED: 1 } as GeolocationPositionError));

afterEach(() => vi.unstubAllGlobals());

it("gives the spot", async () => {
  answer((found) =>
    found({ coords: { latitude: 40.4, longitude: 49.8 } } as unknown as GeolocationPosition),
  );
  expect(await locate()).toEqual({ point: { lat: 40.4, lng: 49.8 } });
});
it("says how to turn it on when it is refused", async () => {
  refuse(1);
  expect(await locate()).toEqual({ problem: LOCATION_OFF });
});
it.each([
  ["no position", 2],
  ["a timeout", 3],
])("says it was not found for %s", async (_, code) => {
  refuse(code);
  expect(await locate()).toEqual({ problem: NOT_FOUND });
});
it("says so too in a browser without location", async () => {
  vi.stubGlobal("navigator", {});
  expect(await locate()).toEqual({ problem: NOT_FOUND });
});
