// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import type { GameSummary } from "@/lib/booking/types";
import { loadMap } from "@/lib/map/load";
import { LOCATION_OFF, locate } from "@/lib/map/locate";
import type { Point } from "@/lib/map/point";
import {
  MapUnsupportedError,
  WHOLE_COUNTRY,
  type MapHandle,
  type MapOptions,
} from "@/lib/map/types";
import { placesClient } from "@/lib/places/client";
import { GamesMap } from "./games-map";
import { MapDialog } from "./map-dialog";
import { MapsProvider } from "./maps-setup";
import { PlaceMap } from "./place-map";
import { SpotField } from "./spot-field";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/map/load", () => ({ loadMap: vi.fn() }));
vi.mock("@/lib/map/locate", async (original) => ({
  ...(await original<typeof import("@/lib/map/locate")>()),
  locate: vi.fn(),
}));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/places/client", () => ({ placesClient: { get: vi.fn() } }));

const BAKU: Point = { lat: 40.4093, lng: 49.8671 };
const GANJA: Point = { lat: 40.6828, lng: 46.3606 };

// A map without pixels: it keeps its view and shows the pins it is given.
type Fake = MapHandle & { options: MapOptions; tap: (at: Point) => void };
const maps: Fake[] = [];
function createMap(container: HTMLElement, options: MapOptions): MapHandle {
  let view = options.view;
  const move = (to: Partial<typeof view>) => {
    view = { ...view, ...to };
    options.onMove?.();
  };
  const fake: Fake = {
    options,
    tap: (at) => options.onTap?.(at),
    view: () => view,
    sees: () => true,
    go: vi.fn(move),
    fit: vi.fn(([first]: Point[], zoom: number) => first && move({ center: first, zoom })),
    cover: vi.fn(),
    reveal: vi.fn(),
    zoomBy: vi.fn((step: number) => move({ zoom: view.zoom + step })),
    setTheme: vi.fn(),
    pin(element) {
      container.append(element);
      return () => element.remove();
    },
    destroy: vi.fn(),
  };
  maps.push(fake);
  // the real one also reports once it is made, after createMap has returned
  queueMicrotask(() => act(() => (options.onMove?.(), options.onReady())));
  return fake;
}
const lastMap = () => maps.at(-1)!;

const game = (id: string, point: Point | null, title = `Game ${id}`): GameSummary => ({
  id,
  sport: "padel",
  title,
  startsAt: "2026-12-23T15:30:00.000Z",
  endsAt: null,
  locationText: "School yard",
  venue: null,
  city: null,
  point,
  skillLevel: null,
  capacity: 4,
  confirmedCount: 1,
  spotsLeft: 3,
  status: "open",
  started: false,
  organizer: { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
  going: [{ id: "o", name: "Elvin", picture: "/avatars/any-1.svg" }],
  viewer: { role: "player", participationId: null, status: null, cancelledBy: null, change: null },
  pendingCount: null,
});
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const settle = () => act(async () => {});

let scroll: (seen: boolean) => void; // brings a small map near the screen, or not
beforeEach(() => {
  maps.length = 0;
  vi.mocked(loadMap).mockReset();
  vi.mocked(loadMap).mockResolvedValue({ createMap });
  vi.mocked(toast).mockReset();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(seen: (entries: { isIntersecting: boolean }[]) => void) {
        scroll = (isIntersecting) => act(() => seen([{ isIntersecting }]));
      }
      observe() {}
      disconnect() {}
    },
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => vi.useRealTimers());

let address = 0; // another one in each test: a map is remembered by its address
const games = [game("a", BAKU), game("b", BAKU), game("c", GANJA), game("d", null)];
async function showGames(href = `/app/games?view=map&n=${address++}`, items = games) {
  const map = (to: string, list = items) => (
    <GamesMap
      games={list}
      now="2026-12-23T08:00:00.000Z"
      href={to}
      listHref="/app/games"
      home={BAKU}
    />
  );
  const shown = render(map(href));
  await settle();
  return { ...shown, href, change: (to: string) => shown.rerender(map(to)) };
}

describe("the map of a list", () => {
  it("starts in the player's city, with a pin for every spot", async () => {
    await showGames();
    expect(lastMap().fit).toHaveBeenCalledExactlyOnceWith([BAKU], expect.any(Number), true);
    expect(button("2 games at School yard")).toHaveTextContent("2");
    expect(button("Game c, Padel, Wed 23 Dec · 19:30")).toBeInTheDocument();
  });
  it("starts with everything when nothing is in the player's city", async () => {
    await showGames(undefined, [game("c", GANJA)]);
    expect(lastMap().fit).toHaveBeenCalledWith([GANJA], expect.any(Number), true);
  });
  it("opens the cards of a tapped pin, clear of them, and closes them", async () => {
    await showGames();
    button(/^2 games/).focus();
    fireEvent.click(button(/^2 games/));
    const cards = screen.getByRole("region", { name: "2 games" });
    expect(cards).toHaveFocus();
    expect(within(cards).getAllByRole("link")).toHaveLength(2);
    expect(button(/^2 games/)).toHaveAttribute("aria-expanded", "true");
    expect(lastMap().cover).toHaveBeenCalledWith(expect.any(Number)); // the cards
    expect(lastMap().reveal).toHaveBeenCalledWith(BAKU);
    fireEvent.click(button("Close"));
    expect(screen.queryByRole("region")).toBeNull();
    fireEvent.click(button(/^2 games/));
    fireEvent.keyDown(screen.getByRole("region"), { key: "Escape" });
    expect(screen.queryByRole("region")).toBeNull();
  });
  it("closes them on a tap beside the pins", async () => {
    await showGames();
    fireEvent.click(button(/^2 games/));
    act(() => lastMap().tap(GANJA));
    expect(screen.queryByRole("region")).toBeNull();
  });
  it("comes closer to pins that stand too close together", async () => {
    await showGames(undefined, [game("a", BAKU), game("c", GANJA)]);
    act(() => lastMap().go({ zoom: 2 }));
    fireEvent.click(button("2 games"));
    expect(lastMap().fit).toHaveBeenLastCalledWith([BAKU, GANJA], expect.any(Number));
    expect(screen.queryByRole("region")).toBeNull();
  });
  it("is as it was left on the way back, and starts afresh for other filters", async () => {
    const { href, unmount } = await showGames();
    fireEvent.click(button(/^2 games/));
    act(() => lastMap().go({ zoom: 13 }));
    unmount();
    const { change } = await showGames(href);
    expect(lastMap().options.view).toEqual({ center: BAKU, zoom: 13 });
    expect(lastMap().fit).not.toHaveBeenCalled();
    expect(screen.getByRole("region", { name: "2 games" })).toBeInTheDocument();
    change("/app/games?view=map&sport=padel");
    expect(screen.queryByRole("region")).toBeNull();
    expect(lastMap().fit).toHaveBeenCalledExactlyOnceWith([BAKU], expect.any(Number), false);
    expect(maps).toHaveLength(2); // the same map moved
  });
  it("goes to the player only when asked, and says how far a place is", async () => {
    vi.mocked(locate).mockResolvedValue({ point: { lat: 40.4193, lng: 49.8671 } });
    await showGames();
    expect(locate).not.toHaveBeenCalled();
    fireEvent.click(button("My location"));
    await settle();
    expect(screen.getByRole("img", { name: "You are here" })).toBeInTheDocument();
    fireEvent.click(button(/^2 games/));
    expect(screen.getByText("1.1 km from you")).toBeInTheDocument();
  });
  it("goes on without a location that is refused", async () => {
    vi.mocked(locate).mockResolvedValue({ problem: LOCATION_OFF });
    await showGames();
    fireEvent.click(button("My location"));
    await settle();
    expect(toast).toHaveBeenCalledWith({ message: LOCATION_OFF, variant: "warning" });
    expect(button(/^2 games/)).toBeInTheDocument();
  });
});

describe("a map that does not come", () => {
  const failed = () => screen.queryByText("The map didn't load");

  it("offers to try again, and the list", async () => {
    vi.mocked(loadMap).mockRejectedValueOnce(new Error("offline"));
    await showGames();
    expect(failed()).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Show list" })).toHaveAttribute("href", "/app/games");
    fireEvent.click(button("Try again"));
    await settle();
    expect(failed()).toBeNull();
    expect(button(/^2 games/)).toBeInTheDocument();
  });
  it("tries again by itself when the connection is back", async () => {
    vi.mocked(loadMap).mockRejectedValueOnce(new Error("offline"));
    await showGames();
    act(() => void window.dispatchEvent(new Event("online")));
    await settle();
    expect(failed()).toBeNull();
  });
  it("is given up on after a while, and still shown if it comes later", async () => {
    vi.useFakeTimers();
    let come = (_: { createMap: typeof createMap }) => {};
    vi.mocked(loadMap).mockReturnValue(new Promise((resolve) => (come = resolve)));
    await showGames();
    expect(screen.getByText("Loading map")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(20_000));
    expect(failed()).toBeInTheDocument();
    await act(async () => come({ createMap }));
    expect(failed()).toBeNull();
  });
  it("offers only the list where no map can be drawn", async () => {
    vi.mocked(loadMap).mockResolvedValue({
      createMap: () => {
        throw new MapUnsupportedError();
      },
    });
    await showGames();
    expect(screen.getByText("No map here")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Show list" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
});

describe("the place on a page", () => {
  const PLACE = { name: "Sahil Park", address: "Sahil Park, 12 Shore Street, Baku" };

  it("fetches the map only near the screen", async () => {
    render(<PlaceMap {...PLACE} point={BAKU} />);
    await settle();
    expect(loadMap).not.toHaveBeenCalled();
    scroll(false);
    expect(loadMap).not.toHaveBeenCalled();
    scroll(true);
    await settle();
    expect(lastMap().options).toMatchObject({ still: true, view: { center: BAKU } });
  });
  it("opens a large map with the address, and the way there", async () => {
    render(<PlaceMap {...PLACE} point={BAKU} />);
    fireEvent.click(button("Open the map of Sahil Park"));
    await settle();
    const large = within(screen.getByRole("dialog", { name: "Sahil Park" }));
    expect(large.getByText("12 Shore Street, Baku")).toBeInTheDocument();
    expect(lastMap().options.still).toBeUndefined();
    fireEvent.click(large.getByRole("button", { name: "Directions" }));
    expect(large.getByRole("link", { name: "Google Maps" })).toHaveAttribute(
      "href",
      expect.stringContaining("destination=40.4093%2C49.8671"),
    );
    // closing the sheet leaves the map under it open
    fireEvent.click(large.getAllByRole("button", { name: "Close" }).at(-1)!);
    expect(large.queryByRole("link", { name: "Google Maps" })).toBeNull();
    expect(large.getByRole("button", { name: "Directions" })).toBeInTheDocument();
  });
  describe("that is one of Google's", () => {
    const GOOGLE = { id: "ChIJ1", ownSpot: false };
    const get = vi.mocked(placesClient.get);
    async function openGoogle(place: Partial<React.ComponentProps<typeof PlaceMap>> = {}) {
      render(
        <MapsProvider setup={{ googleKey: "browser-key", search: true }}>
          <PlaceMap name="School 20" address="School 20, Baku" point={BAKU} askAddress {...place} />
        </MapsProvider>,
      );
      await settle();
      expect(get).not.toHaveBeenCalled(); // each answer costs, so not before it is opened
      fireEvent.click(button("Open the map of School 20"));
      await settle();
      return within(screen.getByRole("dialog"));
    }
    beforeEach(() => {
      get.mockReset();
      get.mockResolvedValue({ id: "ChIJ1", address: "Tbilisi Avenue 5", point: BAKU, city: null });
    });

    it("asks for its street on the large map, which is Google's too", async () => {
      const large = await openGoogle({ googlePlace: GOOGLE });
      expect(loadMap).toHaveBeenCalledWith("browser-key");
      expect(get).toHaveBeenCalledExactlyOnceWith("ChIJ1", undefined, expect.any(AbortSignal));
      expect(large.getByText("Tbilisi Avenue 5, Baku")).toBeInTheDocument();
      fireEvent.click(large.getByRole("button", { name: "Directions" }));
      expect(large.getByRole("link", { name: "Google Maps" })).toHaveAttribute(
        "href",
        expect.stringContaining("destination_place_id=ChIJ1"),
      );
    });
    it("shows the map without a street that didn't come", async () => {
      get.mockRejectedValue(new Error("offline"));
      const large = await openGoogle({ googlePlace: GOOGLE });
      expect(large.getByText("Baku")).toBeInTheDocument();
    });
    it.each([
      ["a pin that was moved", { googlePlace: { ...GOOGLE, ownSpot: true } }],
      ["a place with an address of its own", { googlePlace: GOOGLE, askAddress: false }],
    ])("doesn't ask for %s", async (_, place) => {
      await openGoogle(place);
      expect(get).not.toHaveBeenCalled();
    });
  });
  it("has only a search for its words without an exact spot", () => {
    render(<PlaceMap {...PLACE} point={null} />);
    expect(screen.queryByRole("button", { name: /^Open the map/ })).toBeNull();
    fireEvent.click(button("Find on a map"));
    expect(screen.getByRole("link", { name: "Waze" })).toHaveAttribute(
      "href",
      expect.stringContaining("q=Sahil+Park%2C+12+Shore+Street%2C+Baku"),
    );
  });
});

describe("the exact spot in a form", () => {
  const onChange = vi.fn();
  beforeEach(() => onChange.mockReset());
  async function open(value: Point | null, near: Point | null = null) {
    const shown = render(<SpotField value={value} near={near} onChange={onChange} />);
    fireEvent.click(button(value ? "Change the spot" : "Set on the map"));
    await settle();
    return shown;
  }

  it("starts at the city, or else with the whole country, and at the spot there is", async () => {
    const { unmount } = await open(null, GANJA);
    expect(lastMap().options.view.center).toEqual(GANJA);
    unmount();
    const { unmount: gone } = await open(null);
    expect(lastMap().options.view).toEqual(WHOLE_COUNTRY);
    gone();
    await open(BAKU, GANJA);
    expect(lastMap().options.view.center).toEqual(BAKU);
  });
  it("takes a spot only from close up, and gives the middle of the map", async () => {
    await open(null, BAKU);
    expect(screen.queryByRole("button", { name: "Set this spot" })).toBeNull();
    const main = screen.getAllByRole("button", { name: "Zoom in" }).at(-1)!;
    fireEvent.click(main);
    act(() => lastMap().tap({ lat: 40.41234567, lng: 49.87654321 }));
    fireEvent.click(button("Set this spot"));
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ lat: 40.412346, lng: 49.876543 });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("says so under the map when the location is refused", async () => {
    vi.mocked(locate).mockResolvedValue({ problem: LOCATION_OFF });
    await open(null, BAKU);
    fireEvent.click(button("My location"));
    await settle();
    expect(screen.getByText(LOCATION_OFF)).toBeInTheDocument();
  });
  it("can't be set on a map that didn't load", async () => {
    vi.mocked(loadMap).mockRejectedValue(new Error("offline"));
    await open(BAKU);
    expect(screen.getAllByRole("button", { name: "Zoom in" }).at(-1)).toBeDisabled();
    fireEvent.click(button("Close"));
    expect(onChange).not.toHaveBeenCalled();
  });
  it("keeps the focus in the field when the spot comes and goes", async () => {
    const { rerender } = await open(BAKU);
    fireEvent.click(button("Close"));
    fireEvent.click(button("Remove the spot"));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
    rerender(<SpotField value={null} near={null} onChange={onChange} />);
    await waitFor(() => expect(button("Set on the map")).toBeInTheDocument());
  });
});

describe("a screen over the page", () => {
  it("leaves room for the phone's keyboard, but not for a zoom with two fingers", () => {
    const seen = Object.assign(new EventTarget(), { height: 768, offsetTop: 0, scale: 1 });
    vi.stubGlobal("visualViewport", seen);
    vi.stubGlobal("innerHeight", 768);
    render(
      <MapDialog open onClose={() => {}} title="Location">
        a search
      </MapDialog>,
    );
    const { style } = screen.getByRole("dialog");
    const change = (to: Partial<typeof seen>) => {
      Object.assign(seen, to);
      seen.dispatchEvent(new Event("resize"));
    };
    expect(style.paddingBottom).toBe("0px");
    change({ height: 468 });
    expect(style.paddingBottom).toBe("300px");
    change({ offsetTop: 40 }); // the browser moved the page up
    expect([style.paddingTop, style.paddingBottom]).toEqual(["40px", "260px"]);
    change({ height: 384, offsetTop: 0, scale: 2 });
    expect([style.paddingTop, style.paddingBottom]).toEqual(["0px", "0px"]);
    vi.unstubAllGlobals();
  });
});
