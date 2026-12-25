// e2e/helpers/google.ts
// Google Maps for the tests. They never ask the real one: it isn't theirs to load, it may not be
// kept, and every question counts towards the monthly allowance of the deployment they run on.
import { expect, type BrowserContext, type Page } from "@playwright/test";

const LIBRARY = "https://maps.googleapis.com/**";
const SETUP = /(\\?")googleKey\1:(?:null|\\?"[^"\\]*\\?"),\1search\1:(?:true|false)/g;

// For every browser of the tests: Google's map doesn't load, and its search finds nothing.
export async function withoutGoogle(context: BrowserContext) {
  await context.route(LIBRARY, (route) => route.abort());
  await context.route(/\/api\/v1\/places\?/, (route) => route.fulfill({ json: { items: [] } }));
  await context.route(/\/api\/v1\/places\/./, (route) => route.abort());
}

// Which map a page shows depends on the keys of the server the tests run against. This decides
// it instead, by changing what the server tells the page (components/map/maps-setup.tsx).
export async function showMaps(page: Page, which: "free" | "google") {
  const isGoogle = which === "google";
  await page.context().route("**/*", async (route) => {
    const request = route.request();
    const isPage = request.resourceType() === "document" || request.headers()["rsc"];
    if (!isPage) return route.fallback();
    const response = await route.fetch({ maxRedirects: 0 });
    const {
      "content-encoding": _,
      "content-length": __,
      ...headers
    } = Object.fromEntries(response.headersArray().map((h) => [h.name.toLowerCase(), h.value]));
    const body = (await response.text()).replace(
      SETUP,
      (_, q) => `${q}googleKey${q}:${isGoogle ? `${q}e2e${q}` : "null"},${q}search${q}:${isGoogle}`,
    );
    return route.fulfill({ status: response.status(), headers, body });
  });
  if (!isGoogle) return;
  await page
    .context()
    .route(LIBRARY, (route) =>
      route.fulfill({ contentType: "text/javascript", body: `(${standIn})();` }),
    );
}

export type FoundPlace = {
  id: string;
  name: string;
  area: string;
  address: string | null;
  city: { key: string; name: string } | null;
  point: { lat: number; lng: number };
};
// What Google finds, whatever is searched for.
export async function googleFinds(page: Page, ...places: FoundPlace[]) {
  await page
    .context()
    .route(/\/api\/v1\/places\?/, (route) =>
      route.fulfill({ json: { items: places.map(({ id, name, area }) => ({ id, name, area })) } }),
    );
  await page.context().route(/\/api\/v1\/places\/./, (route) => {
    const place = places.find((p) => route.request().url().includes(`/places/${p.id}`));
    if (!place) return route.abort();
    const { id, address, city, point } = place;
    return route.fulfill({ json: { place: { id, address, city, point } } });
  });
}

export async function googleReady(page: Page) {
  await expect(page.locator(".mp-frame[aria-busy=false] .e2e-google").last()).toBeVisible();
  await expect(page.locator(".mp-notice")).toHaveCount(0);
}

// The parts of Google's library that src/lib/map/google.ts uses: a map without a picture, where
// places are where they would be. Runs in the browser, so it can use nothing from outside.
function standIn() {
  type LatLng = { lat: number; lng: number };
  type Listener = { name: string; call: (event?: unknown) => void; once: boolean };
  const world = (p: LatLng) => {
    const sin = Math.sin((p.lat * Math.PI) / 180);
    return { x: p.lng / 360 + 0.5, y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI) };
  };
  const fromWorld = (x: number, y: number): LatLng => ({
    lng: (x - 0.5) * 360,
    lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI,
  });

  class Map {
    listeners: Listener[] = [];
    overlays = new Set<OverlayView>();
    pane = document.createElement("div");
    constructor(
      readonly box: HTMLElement,
      private options: { center: LatLng; zoom: number },
    ) {
      box.classList.add("e2e-google");
      this.pane.style.cssText = "position:absolute;left:50%;top:50%";
      box.append(this.pane);
      box.addEventListener("click", (e) => {
        if (this.pane.contains(e.target as Node)) return;
        const seen = box.getBoundingClientRect();
        const middle = world(this.options.center);
        const size = 256 * 2 ** this.options.zoom;
        const at = fromWorld(
          middle.x + (e.clientX - seen.x - seen.width / 2) / size,
          middle.y + (e.clientY - seen.y - seen.height / 2) / size,
        );
        this.tell("click", { latLng: { toJSON: () => at } });
      });
      setTimeout(() => ["projection_changed", "idle", "tilesloaded"].forEach((n) => this.tell(n)));
    }
    getCenter = () => ({ toJSON: () => this.options.center });
    getZoom = () => this.options.zoom;
    setOptions() {}
    moveCamera(to: { center: LatLng; zoom: number }) {
      this.options = { ...this.options, ...to };
      this.overlays.forEach((o) => o.draw?.());
      this.tell("idle");
    }
    addListener(name: string, call: Listener["call"], once = false) {
      this.listeners.push({ name, call, once });
    }
    tell(name: string, event?: unknown) {
      const told = this.listeners.filter((l) => l.name === name);
      this.listeners = this.listeners.filter((l) => !told.includes(l) || !l.once);
      told.forEach((l) => l.call(event));
    }
    pixel(at: LatLng) {
      const [p, middle] = [world(at), world(this.options.center)];
      const size = 256 * 2 ** this.options.zoom;
      return { x: (p.x - middle.x) * size, y: (p.y - middle.y) * size };
    }
  }

  class OverlayView {
    map: Map | null = null;
    onAdd?: () => void;
    draw?: () => void;
    onRemove?: () => void;
    static preventMapHitsFrom() {} // the map looks where a click was
    setMap(map: Map | null) {
      this.map?.overlays.delete(this);
      if (this.map && !map) this.onRemove?.();
      this.map = map;
      map?.overlays.add(this);
      if (!map) return;
      this.onAdd?.();
      this.draw?.();
    }
    getPanes = () => ({ overlayMouseTarget: this.map!.pane });
    getProjection = () => ({ fromLatLngToDivPixel: (at: LatLng) => this.map!.pixel(at) });
  }

  const maps = {
    Map,
    OverlayView,
    LatLng: class {
      lat: number;
      lng: number;
      constructor({ lat, lng }: LatLng) {
        this.lat = lat;
        this.lng = lng;
      }
    },
    event: {
      addListenerOnce: (map: Map, name: string, call: () => void) =>
        map.addListener(name, call, true),
      clearInstanceListeners: (map: Map) => (map.listeners = []),
    },
    importLibrary: async () => maps,
  };
  Object.assign(window, { google: { maps } });
  (window as unknown as { squadMapsLoaded: () => void }).squadMapsLoaded();
}
