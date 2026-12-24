// src/lib/ui/crop.test.ts
import { describe, expect, it } from "vitest";
import { drag, fit, sideOf, startOf, ZOOM_MAX, type Crop, type Size } from "./crop";

const portrait: Size = { width: 600, height: 1200 };
const landscape: Size = { width: 1200, height: 600 };

const inside = (photo: Size, { zoom, x, y }: Crop) => {
  const half = sideOf(photo, zoom) / 2;
  for (const [at, length] of [
    [x * photo.width, photo.width],
    [y * photo.height, photo.height],
  ]) {
    expect(at! - half).toBeGreaterThanOrEqual(-1e-6);
    expect(at! + half).toBeLessThanOrEqual(length! + 1e-6);
  }
};

describe("a crop", () => {
  it("starts with as much as fits, a little above the middle of a portrait", () => {
    expect(startOf(portrait)).toEqual({ zoom: 1, x: 0.5, y: 0.4 });
    expect(sideOf(portrait, 1)).toBe(600);
    expect(startOf(landscape)).toEqual({ zoom: 1, x: 0.5, y: 0.5 }); // no room to move up
  });

  it.each([portrait, landscape, { width: 500, height: 500 }])(
    "never leaves the photo, however far it is dragged (%o)",
    (photo) => {
      for (const zoom of [1, 1.7, ZOOM_MAX])
        for (const by of [-9, -0.3, 0.3, 9])
          inside(photo, drag(photo, { ...startOf(photo), zoom }, by, -by));
    },
  );

  it("follows the finger: a drag to the right shows what was on the left", () => {
    const from = fit(landscape, { zoom: 2, x: 0.5, y: 0.5 });
    // the square is 300 px wide at zoom 2, so half of it is 150 of 1200
    expect(drag(landscape, from, 0.5, 0)).toEqual({ zoom: 2, x: 0.375, y: 0.5 });
  });

  it("keeps the zoom in its range, and moves back in when zooming out at an edge", () => {
    expect(fit(portrait, { zoom: 99, x: 0.5, y: 0.5 }).zoom).toBe(ZOOM_MAX);
    expect(fit(portrait, { zoom: 0.2, x: 0, y: 0 })).toEqual({ zoom: 1, x: 0.5, y: 0.25 });
  });
});
