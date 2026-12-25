// src/lib/map/google.ts
// Google Maps behind the map adapter: the only file that talks to its library. Load it through
// loadMap in load.ts. It is Google's picture map, so it needs no WebGL and takes its colours
// from us (google-style.ts).
import { centerFor, onScreen, viewOf, type Size } from "./camera";
import { backgroundOf, googleStyle } from "./google-style";
import type { Point } from "./point";
import { MAX_ZOOM, type MapHandle, type MapOptions, type View } from "./types";

declare global {
  interface Window {
    squadMapsLoaded?: () => void;
    gm_authFailure?: () => void; // Google calls it when it refuses the key
  }
}

const CLOSER = 1; // Google's world is 256 pixels wide at zoom 0, ours is 512
// so that a pin at the edge is whole, and not under the buttons on the right
const EDGES = { top: 64, right: 84, bottom: 48, left: 40 };

const refused = new Set<() => void>(); // of every map on the page
let library: Promise<void> | null = null;

// The library comes from Google, once per page. After a failure it can be asked for again.
export function loadGoogle(key: string): Promise<void> {
  library ??= new Promise<void>((resolve, reject) => {
    window.squadMapsLoaded = resolve;
    window.gm_authFailure = () => refused.forEach((report) => report());
    const script = document.createElement("script");
    const query = new URLSearchParams({
      key,
      v: "quarterly",
      language: "en", // like the app
      loading: "async",
      callback: "squadMapsLoaded",
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${query}`;
    script.async = true;
    script.onerror = () => {
      script.remove();
      reject(new Error("Google Maps didn't load"));
    };
    document.head.append(script);
  })
    .then(async () => void (await google.maps.importLibrary("maps")))
    .catch((error: unknown) => {
      library = null;
      throw error;
    });
  return library;
}

export function createMap(container: HTMLElement, options: MapOptions): MapHandle {
  const { theme, still, label, onReady, onFail, onMove, onTap } = options;
  // Google takes over the element it gets, and this one also makes room for the cards
  const box = document.createElement("div");
  box.className = "mp-google";
  container.replaceChildren(box);
  container.setAttribute("role", still ? "img" : "region");
  container.setAttribute("aria-label", label);
  box.inert = !!still;

  const map = new google.maps.Map(box, {
    ...camera(options.view),
    minZoom: 3 + CLOSER,
    maxZoom: MAX_ZOOM + CLOSER,
    isFractionalZoomEnabled: true,
    styles: googleStyle(theme),
    backgroundColor: backgroundOf(theme),
    disableDefaultUI: true, // our own buttons are beside it
    // with a button that lists them, so not where there is no keyboard
    keyboardShortcuts: !still && matchMedia("(any-pointer: fine)").matches,
    clickableIcons: false,
    gestureHandling: still ? "none" : "greedy", // the page around it never scrolls
  });

  const size = (): Size => ({ width: box.clientWidth, height: box.clientHeight });
  let last = options.view;
  const view = (): View => {
    const center = map.getCenter();
    const zoom = map.getZoom();
    // a map that Google refused forgets both
    if (center && zoom !== undefined) last = { center: center.toJSON(), zoom: zoom - CLOSER };
    return last;
  };
  let covered = 0;
  const flight = new Flight(view, (to) => map.moveCamera(camera(to)));
  // a finger on the map stops it
  for (const touch of ["pointerdown", "wheel", "keydown"]) {
    box.addEventListener(touch, flight.stop, { capture: true, passive: true });
  }

  google.maps.event.addListenerOnce(map, "tilesloaded", onReady);
  refused.add(onFail);
  if (onMove) {
    map.addListener("idle", onMove);
    // the pins don't wait for the picture
    google.maps.event.addListenerOnce(map, "projection_changed", onMove);
  }
  if (onTap) {
    map.addListener("click", (e: google.maps.MapMouseEvent) => {
      if (e.latLng) onTap(e.latLng.toJSON());
    });
  }

  const pins = new Set<google.maps.OverlayView>();
  return {
    view,
    sees(at) {
      const { width, height } = size();
      const { x, y } = onScreen(at, view(), { width, height });
      return x > -60 && y > -60 && x < width + 60 && y < height + 60;
    },
    go: (to) => flight.to({ ...view(), ...to }, 500),
    fit(points, maxZoom, jump) {
      if (points.length) flight.to(viewOf(points, size(), EDGES, maxZoom), jump ? 0 : 500);
    },
    cover(height) {
      // Google's name has to stay in sight, so the map ends where the cards start. What is seen
      // of it stays where it is.
      if (height === covered) return;
      const { center, zoom } = view();
      const before = size();
      covered = height;
      box.style.bottom = `${covered}px`;
      const after = size();
      const middle = { x: before.width / 2, y: before.height / 2 };
      flight.to({ center: centerFor(center, middle, zoom, after), zoom }, 0);
    },
    reveal(at) {
      const { width, height } = size();
      const now = view();
      const { x, y } = onScreen(at, now, { width, height });
      if (x > 30 && x < width - 30 && y > 60 && y < height - 40) return;
      const to = { x: width / 2, y: height / 2 + 20 };
      flight.to({ ...now, center: centerFor(at, to, now.zoom, { width, height }) }, 400);
    },
    zoomBy(step) {
      const now = view();
      flight.to({ ...now, zoom: Math.min(Math.max(now.zoom + step, 3), MAX_ZOOM) }, 250);
    },
    setTheme: (next) => map.setOptions({ styles: googleStyle(next) }),
    pin(element, at, anchor) {
      const overlay = pinOverlay(element, at, anchor);
      overlay.setMap(map);
      pins.add(overlay);
      return () => {
        overlay.setMap(null);
        pins.delete(overlay);
      };
    },
    destroy() {
      flight.stop();
      refused.delete(onFail);
      pins.forEach((overlay) => overlay.setMap(null));
      google.maps.event.clearInstanceListeners(map);
      box.remove();
    },
  };
}

const camera = ({ center, zoom }: View): google.maps.CameraOptions => ({
  center,
  zoom: zoom + CLOSER,
});

// An element of ours at a point of the map. (Google's own markers with an element need a map
// that is styled on its website instead of here.)
function pinOverlay(
  element: HTMLElement,
  at: Point,
  anchor: "center" | "bottom",
): google.maps.OverlayView {
  const overlay = new google.maps.OverlayView();
  overlay.onAdd = () => {
    google.maps.OverlayView.preventMapHitsFrom(element); // a tap on a pin is the pin's own
    overlay.getPanes()!.overlayMouseTarget.append(element);
  };
  overlay.draw = () => {
    const spot = overlay.getProjection().fromLatLngToDivPixel(new google.maps.LatLng(at));
    if (!spot) return;
    const up = anchor === "bottom" ? "-100%" : "-50%";
    element.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, ${up})`;
  };
  overlay.onRemove = () => element.remove();
  return overlay;
}

// Moves the map a little in every frame. Google's own movements jump when the way is long.
class Flight {
  private frame = 0;
  constructor(
    private readonly from: () => View,
    private readonly show: (view: View) => void,
  ) {}

  to(target: View, ms: number) {
    this.stop();
    if (!ms || matchMedia("(prefers-reduced-motion: reduce)").matches) return this.show(target);
    const start = this.from();
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - began) / ms, 1);
      const eased = 1 - (1 - t) ** 3;
      const mix = (a: number, b: number) => a + (b - a) * eased;
      this.show({
        center: {
          lat: mix(start.center.lat, target.center.lat),
          lng: mix(start.center.lng, target.center.lng),
        },
        zoom: mix(start.zoom, target.zoom),
      });
      if (t < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  stop = () => cancelAnimationFrame(this.frame);
}
