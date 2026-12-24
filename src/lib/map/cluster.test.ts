import { describe, expect, it } from "vitest";
import { clusterSpots, groupBySpot, toPixels } from "./cluster";

const at = (id: string, lat: number, lng: number) => ({ id, point: { lat, lng } });
const BAKU = [40.4093, 49.8671] as const;
const GANJA = [40.6828, 46.3606] as const;

describe("groupBySpot", () => {
  it("puts what is at one spot together, in order, and leaves out what has no spot", () => {
    const items = [
      at("a", ...BAKU),
      { id: "b", point: null },
      at("c", ...GANJA),
      at("d", BAKU[0] + 0.000001, BAKU[1]), // the same door, a few centimetres away
    ];
    expect(groupBySpot(items).map((s) => s.items.map((i) => i.id))).toEqual([["a", "d"], ["c"]]);
  });
});

describe("toPixels", () => {
  it("puts 0, 0 in the middle of the world, east to the right and north up", () => {
    expect(toPixels({ lat: 0, lng: 0 }, 0)).toEqual({ x: 256, y: 256 });
    const baku = toPixels({ lat: BAKU[0], lng: BAKU[1] }, 1);
    expect(baku.x).toBeGreaterThan(512);
    expect(baku.y).toBeLessThan(512);
  });
});

describe("clusterSpots", () => {
  // two in the centre of Baku, about 400 m apart, and one in Ganja
  const spots = groupBySpot([
    at("a", ...BAKU),
    at("b", BAKU[0] + 0.0036, BAKU[1]),
    at("c", BAKU[0] + 0.0036, BAKU[1]),
    at("d", ...GANJA),
  ]);
  const ids = (zoom: number) =>
    clusterSpots(spots, zoom).map((pin) => pin.spots.flatMap((s) => s.items.map((i) => i.id)));

  it("joins spots that would overlap, on the fullest one, and counts what is in them", () => {
    expect(ids(10)).toEqual([["b", "c", "a"], ["d"]]);
    const [pin] = clusterSpots(spots, 10);
    expect(pin).toMatchObject({ count: 3, point: spots[1].point });
  });
  it("takes them apart closer up", () => {
    expect(ids(16)).toHaveLength(3);
  });
  it("loses nothing, at any zoom", () => {
    for (let zoom = 0; zoom <= 18; zoom++) expect(ids(zoom).flat().sort().join("")).toBe("abcd");
  });
  it("does not depend on the order", () => {
    const back = clusterSpots([...spots].reverse(), 10).map((pin) => pin.key);
    expect(back).toEqual(clusterSpots(spots, 10).map((pin) => pin.key));
  });
});
