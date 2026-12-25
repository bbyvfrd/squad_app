// src/lib/map/camera.ts
// Where a map has to look to show something: flat map arithmetic, for a library that doesn't
// answer it before its own first picture. Zoom counts as in View: at 0 the world is 512 pixels
// wide. Pure.
import type { Point } from "./point";
import type { View } from "./types";

export type Size = { width: number; height: number };
type Edges = { top: number; right: number; bottom: number; left: number };
type Pixel = { x: number; y: number };

const WORLD = 512;
const rad = Math.PI / 180;

function toWorld({ lat, lng }: Point, zoom: number): Pixel {
  const size = WORLD * 2 ** zoom;
  const sin = Math.sin(lat * rad);
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

function fromWorld({ x, y }: Pixel, zoom: number): Point {
  const size = WORLD * 2 ** zoom;
  const n = Math.PI * (1 - (2 * y) / size);
  return { lat: Math.atan(Math.sinh(n)) / rad, lng: (x / size) * 360 - 180 };
}

// Where a point is in the map's box, from its top left corner.
export function onScreen(point: Point, { center, zoom }: View, box: Size): Pixel {
  const at = toWorld(point, zoom);
  const middle = toWorld(center, zoom);
  return { x: at.x - middle.x + box.width / 2, y: at.y - middle.y + box.height / 2 };
}

// The centre that brings the point to that place of the box.
export function centerFor(point: Point, to: Pixel, zoom: number, box: Size): Point {
  const at = toWorld(point, zoom);
  return fromWorld({ x: at.x - to.x + box.width / 2, y: at.y - to.y + box.height / 2 }, zoom);
}

// Shows all the points, inside the edges and no closer than `maxZoom`.
export function viewOf(points: Point[], box: Size, edges: Edges, maxZoom: number): View {
  const world = points.map((p) => toWorld(p, 0));
  const xs = world.map((p) => p.x);
  const ys = world.map((p) => p.y);
  const [left, right, top, bottom] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const width = Math.max(box.width - edges.left - edges.right, 1);
  const height = Math.max(box.height - edges.top - edges.bottom, 1);
  const zoom = Math.min(
    maxZoom,
    Math.log2(width / (right - left)), // one point alone: Infinity
    Math.log2(height / (bottom - top)),
  );
  const middle = fromWorld({ x: (left + right) / 2, y: (top + bottom) / 2 }, 0);
  const to = { x: edges.left + width / 2, y: edges.top + height / 2 };
  return { center: centerFor(middle, to, zoom, box), zoom };
}
