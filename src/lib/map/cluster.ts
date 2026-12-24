// src/lib/map/cluster.ts
// Which things share a pin (maps spec, M4). Pure.
import type { Point } from "./point";

export type OnMap = { id: string; point: Point | null };

// Everything at one spot: the games of one venue, say.
export type Spot<T> = { key: string; point: Point; items: T[] };
// One pin on the screen: a spot, or several that are too close to tell apart.
export type Pin<T> = { key: string; point: Point; spots: Spot<T>[]; count: number };

// Five decimals are about a metre.
const keyOf = ({ lat, lng }: Point) => `${lat.toFixed(5)},${lng.toFixed(5)}`;

export function groupBySpot<T extends OnMap>(items: T[]): Spot<T>[] {
  const spots = new Map<string, Spot<T>>();
  for (const item of items) {
    if (!item.point) continue;
    const key = keyOf(item.point);
    const spot = spots.get(key);
    if (spot) spot.items.push(item);
    else spots.set(key, { key, point: item.point, items: [item] });
  }
  return [...spots.values()];
}

const TILE = 512; // pixels, the size of the world at zoom 0

// Where a point is on the whole map drawn at `zoom`, in pixels.
export function toPixels({ lat, lng }: Point, zoom: number): { x: number; y: number } {
  const size = TILE * 2 ** zoom;
  const sin = Math.sin((Math.min(85, Math.max(-85, lat)) * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

const REACH = 46; // pixels: two pins closer than this would overlap

// It depends on the zoom only, not on what is in view, so pins never regroup while the map is
// being moved. The fullest spots come first and take the ones around them.
export function clusterSpots<T>(spots: Spot<T>[], zoom: number): Pin<T>[] {
  const left = spots
    .map((spot) => ({ spot, ...toPixels(spot.point, zoom) }))
    .sort(
      (a, b) => b.spot.items.length - a.spot.items.length || (a.spot.key < b.spot.key ? -1 : 1),
    );
  const taken = new Set<string>();
  const pins: Pin<T>[] = [];
  for (const at of left) {
    if (taken.has(at.spot.key)) continue;
    const near = left.filter(
      (o) => !taken.has(o.spot.key) && Math.hypot(o.x - at.x, o.y - at.y) < REACH,
    );
    near.forEach((o) => taken.add(o.spot.key));
    const together = near.map((o) => o.spot);
    pins.push({
      key: at.spot.key,
      point: at.spot.point,
      spots: together,
      count: together.reduce((n, s) => n + s.items.length, 0),
    });
  }
  return pins;
}
