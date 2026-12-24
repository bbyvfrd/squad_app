// src/lib/map/point.test.ts
import { describe, expect, it } from "vitest";
import { distanceKm, formatDistance, optionalPoint, pointColumns, toPoint } from "./point";

const BAKU = { lat: 40.4093, lng: 49.8671 };
const GANJA = { lat: 40.6828, lng: 46.3606 };

describe("optionalPoint", () => {
  it("keeps six decimals", () => {
    expect(optionalPoint.parse({ lat: 40.40931234567, lng: 49.8671 })).toEqual({
      lat: 40.409312,
      lng: 49.8671,
    });
  });
  it("is null when missing", () => {
    expect(optionalPoint.parse(undefined)).toBeNull();
    expect(optionalPoint.parse(null)).toBeNull();
  });
  it.each([
    {},
    { lat: 40 },
    { lat: 90.1, lng: 0 },
    { lat: 0, lng: -180.5 },
    { lat: NaN, lng: 0 },
    { lat: Infinity, lng: 0 },
    { lat: "40.4", lng: "49.8" },
  ])("refuses %o", (value) => {
    expect(optionalPoint.safeParse(value).success).toBe(false);
  });
});

describe("the two columns", () => {
  it("are one point, or none", () => {
    expect(toPoint(BAKU)).toEqual(BAKU);
    expect(toPoint({ lat: 0, lng: 0 })).toEqual({ lat: 0, lng: 0 });
    expect(toPoint({ lat: null, lng: null })).toBeNull();
    expect(pointColumns(BAKU)).toEqual(BAKU);
    expect(pointColumns(null)).toEqual({ lat: null, lng: null });
  });
});

describe("distance", () => {
  it("is measured in a straight line", () => {
    expect(distanceKm(BAKU, BAKU)).toBe(0);
    expect(distanceKm(BAKU, GANJA)).toBeCloseTo(298, -1);
  });
  it.each([
    [0, "10 m"],
    [0.123, "120 m"],
    [0.996, "1.0 km"],
    [1.23, "1.2 km"],
    [9.96, "10 km"],
    [298.4, "298 km"],
  ])("%s km reads %s", (km, text) => {
    expect(formatDistance(km)).toBe(text);
  });
});
