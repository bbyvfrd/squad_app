import { describe, expect, it } from "vitest";
import { centerFor, onScreen, viewOf } from "./camera";

const BAKU = { lat: 40.4093, lng: 49.8671 };
const GANJA = { lat: 40.6828, lng: 46.3606 };
const BOX = { width: 390, height: 600 };
const EDGES = { top: 64, right: 84, bottom: 48, left: 40 };

describe("onScreen", () => {
  it("has the centre in the middle", () => {
    const { x, y } = onScreen(BAKU, { center: BAKU, zoom: 12 }, BOX);
    expect(x).toBeCloseTo(195);
    expect(y).toBeCloseTo(300);
  });
  it("has west on the left and north at the top, twice as far a zoom closer", () => {
    const far = onScreen(GANJA, { center: BAKU, zoom: 6 }, BOX);
    const close = onScreen(GANJA, { center: BAKU, zoom: 7 }, BOX);
    expect(far.x).toBeLessThan(195);
    expect(far.y).toBeLessThan(300);
    expect(close.x - 195).toBeCloseTo(2 * (far.x - 195));
  });
});

it("centerFor brings a point where it is asked to be", () => {
  const to = { x: 100, y: 120 };
  const center = centerFor(GANJA, to, 13, BOX);
  const { x, y } = onScreen(GANJA, { center, zoom: 13 }, BOX);
  expect(x).toBeCloseTo(to.x);
  expect(y).toBeCloseTo(to.y);
});

describe("viewOf", () => {
  it("shows every point inside the edges, and touches two of them", () => {
    const view = viewOf([BAKU, GANJA], BOX, EDGES, 15);
    const [baku, ganja] = [BAKU, GANJA].map((p) => onScreen(p, view, BOX));
    expect(ganja!.x).toBeCloseTo(40);
    expect(baku!.x).toBeCloseTo(390 - 84);
    for (const { y } of [baku!, ganja!]) {
      expect(y).toBeGreaterThanOrEqual(64);
      expect(y).toBeLessThanOrEqual(600 - 48);
    }
  });
  it("comes no closer than asked, also to one point alone", () => {
    const view = viewOf([BAKU], BOX, EDGES, 15);
    expect(view.zoom).toBe(15);
    expect(onScreen(BAKU, view, BOX).x).toBeCloseTo((40 + 390 - 84) / 2);
  });
});
