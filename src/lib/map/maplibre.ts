// src/lib/map/maplibre.ts
// The free map behind the map adapter: the only file that imports MapLibre. It is large, so
// load it through loadMap in load.ts, never directly.
import {
  GPUInitializationError,
  LngLatBounds,
  Map as MapLibre,
  Marker,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Point } from "./point";
import { mapStyle } from "./maplibre-style";
import { MAX_ZOOM, MapUnsupportedError, type MapHandle, type MapOptions } from "./types";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

// so that a pin at the edge is whole, and not under the buttons on the right
const EDGES = { top: 64, right: 84, bottom: 48, left: 40 };
const FAILED_TILES = 3; // so many without a single good one: the tiles can't be reached

export function createMap(container: HTMLElement, options: MapOptions): MapHandle {
  const { view, theme, still, onReady, onFail, onMove, onTap } = options;
  let map: MapLibre;
  try {
    map = new MapLibre({
      container,
      style: mapStyle(theme),
      center: view.center,
      zoom: view.zoom,
      maxZoom: MAX_ZOOM,
      interactive: !still,
      // a flat map with north at the top: easier to read, and nothing to turn back
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      maxPitch: 0,
      attributionControl: { compact: true },
      locale: { "Map.Title": options.label },
    });
  } catch (error) {
    container.replaceChildren(); // what was built before it failed
    if (error instanceof GPUInitializationError) throw new MapUnsupportedError();
    throw error;
  }
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();

  let settled = false; // ready or failed
  let good = 0;
  let bad = 0;
  const settle = (report: () => void) => {
    if (settled) return;
    settled = true;
    report();
  };
  map.on("load", () => settle(good > 0 || bad === 0 ? onReady : onFail));
  map.on("sourcedata", (e) => {
    if (e.tile?.state === "loaded") good++;
  });
  map.on("error", (e) => {
    // One missing tile is a gap in the map. Without the list of tiles, or without any tile,
    // there is no map.
    if ("tile" in e && ++bad < FAILED_TILES) return;
    if (good === 0) settle(onFail);
  });
  if (onMove) {
    map.on("moveend", onMove);
    map.once("styledata", onMove);
  }
  if (onTap) {
    map.on("click", (e) => {
      // a tap on a pin is the pin's own
      if (e.originalEvent.target === map.getCanvas()) onTap(point(e.lngLat));
    });
  }

  let covered = 0;
  return {
    view: () => ({ center: point(map.getCenter()), zoom: map.getZoom() }),
    sees(at) {
      const { x, y } = map.project(at);
      const { clientWidth: w, clientHeight: h } = container;
      return x > -60 && y > -60 && x < w + 60 && y < h + 60;
    },
    // void: the library returns itself, which an effect would take for its cleanup
    go: (to) => void map.easeTo({ ...to, duration: 500 }),
    fit(points, maxZoom, jump) {
      if (points.length === 0) return;
      const bounds = new LngLatBounds();
      points.forEach((p) => bounds.extend(p));
      map.fitBounds(bounds, { padding: EDGES, maxZoom, duration: jump ? 0 : 500 });
    },
    cover: (height) => void (covered = height),
    reveal(at) {
      const { x, y } = map.project(at);
      const { clientWidth: w, clientHeight: h } = container;
      const free = h - covered;
      if (x > 30 && x < w - 30 && y > 60 && y < free - 20) return;
      map.easeTo({ center: at, offset: [0, -covered / 2 + 20], duration: 400 });
    },
    zoomBy: (step) => void map.zoomTo(map.getZoom() + step, { duration: 250 }),
    setTheme: (next) => void map.setStyle(mapStyle(next)),
    pin(element, at, anchor) {
      const marker = new Marker({ element, anchor }).setLngLat(at).addTo(map);
      return () => void marker.remove();
    },
    destroy: () => map.remove(),
  };
}

const point = ({ lat, lng }: { lat: number; lng: number }): Point => ({ lat, lng });
