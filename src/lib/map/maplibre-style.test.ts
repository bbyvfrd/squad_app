import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { describe, expect, it } from "vitest";
import { mapStyle, TILE_HOST } from "./maplibre-style";

describe.each(["light", "dark"] as const)("the %s map", (theme) => {
  it("is a valid style", () => {
    expect(validateStyleMin(mapStyle(theme))).toEqual([]);
  });
  it("asks one host for everything, over https", () => {
    const urls = JSON.stringify(mapStyle(theme)).match(/https?:\/\/[^/"]+/g);
    expect(new Set(urls)).toEqual(new Set([TILE_HOST]));
  });
});

it("has the same layers in both themes, so switching changes the colours only", () => {
  const ids = (theme: "light" | "dark") => mapStyle(theme).layers.map((l) => l.id);
  expect(ids("dark")).toEqual(ids("light"));
});
