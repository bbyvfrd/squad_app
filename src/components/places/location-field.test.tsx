// src/components/places/location-field.test.tsx
// @vitest-environment jsdom
// The location of a game: its card in the form and the screen it opens (place search spec).
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MapsProvider } from "@/components/map/maps-setup";
import type { Page, SportKey } from "@/lib/booking/types";
import { placesClient } from "@/lib/places/client";
import type { PlaceHit } from "@/lib/places/types";
import { venuesClient } from "@/lib/venues/client";
import type { CityOnMap, VenueSummary } from "@/lib/venues/types";
import { LocationField, savedOwnPlace, type Place } from "./location-field";

const { SPOT } = vi.hoisted(() => ({ SPOT: { lat: 40.41, lng: 49.87 } }));
vi.mock("@/lib/venues/client", () => ({ venuesClient: { list: vi.fn() } }));
vi.mock("@/lib/places/client", () => ({ placesClient: { search: vi.fn(), get: vi.fn() } }));
// the maps have their own tests
vi.mock("@/components/map/place-map", () => ({
  StillMap: ({ point }: { point: unknown }) => (
    <span data-testid="map">{JSON.stringify(point)}</span>
  ),
}));
vi.mock("@/components/map/spot-picker", () => ({
  SpotMap: ({
    start,
    near,
    onPick,
  }: Record<"start" | "near", unknown> & { onPick: (p: typeof SPOT) => void }) => (
    <button
      data-start={JSON.stringify(start)}
      data-near={JSON.stringify(near)}
      onClick={() => onPick(SPOT)}
    >
      Set this spot
    </button>
  ),
}));
const list = () => vi.mocked(venuesClient.list);
const search = () => vi.mocked(placesClient.search);
const get = () => vi.mocked(placesClient.get);

const BAKU: CityOnMap = { key: "baku", name: "Baku", center: { lat: 40.4093, lng: 49.8671 } };
const GANJA: CityOnMap = { key: "ganja", name: "Ganja", center: { lat: 40.6828, lng: 46.3606 } };
const CITIES = [BAKU, GANJA];

const venue = (id: string, name: string, sports: SportKey[]): VenueSummary => ({
  id,
  name,
  sports,
  city: { key: "baku", name: "Baku" },
  address: "12 Shore Street, Sabail",
  price: null,
  photo: null,
  point: null,
});
const SAHIL = venue("v1", "Sahil Park", ["football"]);
const STONE = venue("v2", "Stone Court", ["football", "tennis"]);
const BREEZE = venue("v3", "Breeze Hall", ["basketball"]);
const page = (items: VenueSummary[], nextCursor: string | null = null): Page<VenueSummary> => ({
  items,
  nextCursor,
});
// The sport's venues, then everyone's.
function listed(all: VenueSummary[], nextCursor: string | null = null) {
  list().mockImplementation(async ({ sport, q }) => {
    const match = all.filter(
      (v) =>
        (!sport || v.sports.includes(sport)) &&
        (!q || v.name.toLowerCase().includes(q.toLowerCase())),
    );
    return page(match, nextCursor);
  });
}
const YARD: PlaceHit = { id: "g1", name: "School 20", area: "Tbilisi Avenue 5, Baku" };
const DETAIL = {
  id: "g1-now",
  address: "Tbilisi Avenue 5",
  point: { lat: 40.4, lng: 49.84 },
  city: { key: "baku", name: "Baku" },
};

const onChange = vi.fn();
const outerSubmit = vi.fn();
type Setup = {
  sport?: SportKey | null;
  initial?: Place;
  venues?: boolean;
  google?: boolean;
  homeCity?: string | null;
  cities?: CityOnMap[];
};
function Field({ initial = null, google = false, ...props }: Setup) {
  const [value, setValue] = useState<Place>(initial);
  return (
    <MapsProvider setup={{ googleKey: null, search: google }}>
      {/* the screen must not submit the form the field is in */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          outerSubmit();
        }}
      >
        <LocationField
          sport={null}
          venues
          cities={CITIES}
          homeCity="ganja"
          {...props}
          value={value}
          onChange={(p) => {
            onChange(p);
            setValue(p);
          }}
        />
      </form>
    </MapsProvider>
  );
}

const wait = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
async function open(setup: Setup = {}) {
  render(<Field {...setup} />);
  fireEvent.click(screen.getByRole("button", { name: /add a location|change location/i }));
  await wait();
}
const dialog = () => within(screen.getByRole("dialog"));
const box = () => dialog().getByRole("textbox");
const click = (name: string | RegExp) => fireEvent.click(dialog().getByRole("button", { name }));
const type = (value: string) => fireEvent.change(box(), { target: { value } });
async function find(value: string) {
  type(value);
  await wait(300);
}
const rows = () =>
  dialog()
    .queryAllByRole("button", { name: /Sabail/ })
    .map((b) => b.querySelector(".vv-name")?.textContent);
const groups = () =>
  dialog()
    .queryAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);
const title = () => dialog().getByRole("heading", { level: 2 });
const nameBox = () => dialog().getByRole("textbox", { name: /^Name/ });
const city = () => dialog().getByRole("combobox", { name: /^City/ });
const chosen = () => onChange.mock.lastCall?.[0];

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  listed([SAHIL]);
  search().mockResolvedValue([YARD]);
  get().mockResolvedValue(DETAIL);
  // jsdom has no showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => vi.useRealTimers());

describe("the location in the form", () => {
  it("is one card that asks for nothing until it is opened", () => {
    render(<Field />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button")).toHaveAccessibleName(
      "Add a location A venue, or any other place",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(venuesClient.list).not.toHaveBeenCalled();
  });
  it("shows the chosen venue, and takes it away again", async () => {
    await open();
    click(/Sahil Park/);
    await wait();
    expect(chosen()).toEqual({ kind: "venue", venue: SAHIL });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("12 Shore Street, Sabail, Baku")).toBeInTheDocument();
    expect(
      screen.getByText("SQUAD doesn't book venues. Arrange it with the venue directly."),
    ).toBeInTheDocument();
    // the button that opened the screen is gone
    expect(screen.getByRole("button", { name: "Change location" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Remove location" }));
    expect(chosen()).toBeNull();
    expect(screen.getByRole("button", { name: /add a location/i })).toHaveFocus();
  });
  it("asks for a pin where there is none", () => {
    const place = { name: "School yard", city: "baku", googlePlace: null };
    const { unmount } = render(<Field initial={savedOwnPlace({ ...place, point: null })} />);
    expect(screen.getByText("Add a pin and players get directions to it.")).toBeInTheDocument();
    unmount();
    render(<Field initial={savedOwnPlace({ ...place, point: SPOT })} />);
    expect(screen.queryByText(/Add a pin/)).toBeNull();
    expect(screen.getByTestId("map")).toHaveTextContent(JSON.stringify(SPOT));
  });
});

describe("finding a venue", () => {
  it("is on a screen outside the form, with no keyboard until the box is tapped", async () => {
    await open();
    expect(title()).toHaveTextContent("Location");
    expect(box().closest("form")).toBeNull();
    expect(box()).not.toHaveFocus();
    expect(dialog().getByRole("button", { name: "Put a pin on the map" })).toBeInTheDocument();
  });
  it("lists the chosen sport's venues first, then the others, none twice", async () => {
    listed([BREEZE, SAHIL, STONE]);
    await open({ sport: "football" });
    expect(dialog().getByText("SQUAD doesn't book venues.")).toBeInTheDocument();
    expect(groups()).toEqual(["Football venues", "Other venues"]);
    expect(rows()).toEqual(["Sahil Park", "Stone Court", "Breeze Hall"]);
  });
  it("lists one group when no sport is chosen", async () => {
    listed([BREEZE, SAHIL]);
    await open();
    expect(list()).toHaveBeenCalledTimes(1);
    expect(groups()).toEqual(["Venues"]);
  });
  it("has no empty group", async () => {
    listed([BREEZE]);
    await open({ sport: "football" });
    expect(groups()).toEqual(["Other venues"]);
  });
  it("waits for a pause before it searches, then lists the matches together", async () => {
    listed([BREEZE, SAHIL]);
    await open({ sport: "football" });
    list().mockClear();
    type("s");
    await wait(200);
    type("sah");
    await wait(299);
    expect(list()).not.toHaveBeenCalled();
    await wait(1);
    expect(list().mock.calls.map(([q]) => q)).toEqual([
      { sport: "football", q: "sah" },
      { q: "sah" },
    ]);
    expect(groups()).toEqual(["SQUAD venues"]);
    expect(rows()).toEqual(["Sahil Park"]);
  });
  it("never replaces a later answer with a slow earlier one", async () => {
    listed([]);
    await open();
    let answerFirst: (p: Page<VenueSummary>) => void = () => {};
    list().mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)));
    await find("sa");
    list().mockImplementationOnce(async () => page([STONE]));
    await find("stone");
    await act(async () => answerFirst(page([SAHIL])));
    expect(rows()).toEqual(["Stone Court"]);
  });
  it("says Venues didn't load, and loads them again on Try again", async () => {
    list().mockRejectedValue(new TypeError("offline"));
    await open();
    expect(dialog().getByText("Venues didn't load")).toBeInTheDocument();
    listed([SAHIL]);
    click("Try again");
    await wait();
    expect(rows()).toEqual(["Sahil Park"]);
    expect(dialog().queryByText("Venues didn't load")).not.toBeInTheDocument();
  });
  it("searches at once on Enter, and doesn't submit the form", async () => {
    await open();
    type("sah");
    expect(fireEvent.keyDown(box(), { key: "Enter" })).toBe(false);
    await wait();
    expect(list()).toHaveBeenLastCalledWith({ q: "sah" }, expect.any(AbortSignal));
    expect(outerSubmit).not.toHaveBeenCalled();
  });
  it("says to search when there are more venues than it lists", async () => {
    listed([SAHIL], "next");
    await open();
    expect(dialog().getByText("Search to see more venues.")).toBeInTheDocument();
  });
  it("starts over when it is opened again", async () => {
    await open();
    type("sah");
    click("Back");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /add a location/i }));
    await wait();
    expect(box()).toHaveValue("");
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("a place that is no venue, without Google Maps", () => {
  it("is offered under the results as it was typed, with the home city", async () => {
    await open();
    await find("  School yard  ");
    expect(dialog().getByText("No venue matches.")).toBeInTheDocument();
    expect(placesClient.search).not.toHaveBeenCalled();
    click(/Use "School yard"/);
    expect(title()).toHaveTextContent("Check the place");
    expect(title()).toHaveFocus();
    expect(nameBox()).toHaveValue("School yard");
    expect(city()).toHaveValue("ganja");
    click("Use this place");
    expect(chosen()).toEqual({
      kind: "own",
      name: "School yard",
      city: "ganja",
      point: null,
      googlePlace: null,
      address: null,
    });
    expect(outerSubmit).not.toHaveBeenCalled(); // React hands a submit on to the form outside
    expect(screen.getByText("School yard")).toBeInTheDocument();
    expect(screen.getByText("Ganja")).toBeInTheDocument();
  });
  it("still works when the venues didn't load", async () => {
    list().mockRejectedValue(new TypeError("offline"));
    await open();
    await find("School yard");
    expect(dialog().getByText("Venues didn't load")).toBeInTheDocument();
    expect(dialog().getByRole("button", { name: /Use "School yard"/ })).toBeInTheDocument();
  });
  it("asks for no venues while none is listed", async () => {
    await open({ venues: false });
    expect(dialog().getByRole("textbox", { name: "Name of the place" })).toBeInTheDocument();
    await find("School yard");
    expect(venuesClient.list).not.toHaveBeenCalled();
    click(/Use "School yard"/);
    click("Use this place");
    expect(chosen()).toMatchObject({ kind: "own", name: "School yard" });
  });
  it("takes a name too long for a search, without searching for it", async () => {
    await open({ google: true });
    expect(box()).toHaveAttribute("maxlength", "120");
    list().mockClear();
    const long = "a".repeat(81);
    await find(long);
    expect(list()).not.toHaveBeenCalled();
    expect(placesClient.search).not.toHaveBeenCalled();
    expect(groups()).toEqual([]);
    click(/^Use .a+/);
    expect(nameBox()).toHaveValue(long);
  });
  it("needs a name", async () => {
    await open();
    click("Put a pin on the map");
    click("Set this spot");
    click("Use this place");
    expect(dialog().getByText("Name the place")).toBeInTheDocument();
    expect(nameBox()).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(nameBox(), { target: { value: " Old quarry " } });
    expect(dialog().queryByText("Name the place")).toBeNull();
    click("Use this place");
    expect(chosen()).toMatchObject({ name: "Old quarry", point: SPOT });
  });
  it("doesn't ask for a city when the cities didn't load", async () => {
    await open({ cities: [], homeCity: null });
    await find("School yard");
    click(/Use "School yard"/);
    expect(dialog().queryByRole("combobox")).toBeNull();
    click("Use this place");
    expect(chosen()).toMatchObject({ name: "School yard", city: null });
  });
});

describe("a pin", () => {
  it("starts at the home city, and says which city the place is in", async () => {
    await open();
    await find("Old quarry");
    click("Put a pin on the map");
    expect(title()).toHaveTextContent("Place the pin");
    const map = dialog().getByRole("button", { name: "Set this spot" });
    expect(map.dataset).toMatchObject({ start: "null", near: JSON.stringify(GANJA.center) });
    fireEvent.click(map);
    expect(title()).toHaveTextContent("Check the place");
    expect(nameBox()).toHaveValue("Old quarry");
    expect(city()).toHaveValue("baku"); // where the pin is, not where they live
    click("Use this place");
    expect(chosen()).toMatchObject({ name: "Old quarry", city: "baku", point: SPOT });
  });
  it("goes back one step at a time, and keeps what was found", async () => {
    await open();
    await find("sah");
    click("Put a pin on the map");
    click("Back");
    expect(title()).toHaveTextContent("Location");
    expect(box()).toHaveValue("sah");
    expect(rows()).toEqual(["Sahil Park"]);
    // Escape, or the phone's own Back, does the same
    click("Put a pin on the map");
    const cancel = new Event("cancel", { cancelable: true });
    fireEvent(screen.getByRole("dialog"), cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(title()).toHaveTextContent("Location");
    click("Back");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("a place from Google Maps", () => {
  it("comes after the venues, under Google's name, from the third letter", async () => {
    await open({ google: true });
    expect(box()).toHaveAccessibleName("Venue, place or address");
    await find("sa");
    expect(placesClient.search).not.toHaveBeenCalled();
    expect(
      dialog().getByText("Type a little more to search places and addresses."),
    ).toBeInTheDocument();
    await find("sah");
    expect(groups()).toEqual(["SQUAD venues", "Google Maps"]);
    expect(search().mock.lastCall![0]).toMatchObject({ q: "sah", near: GANJA.center });
    expect(dialog().getByRole("button", { name: /School 20 Tbilisi/ })).toBeInTheDocument();
    // Google knew something, so a bare name isn't offered
    expect(dialog().queryByRole("button", { name: /^Use "/ })).toBeNull();
  });
  it("brings its spot, address and city, and can be renamed", async () => {
    await open({ google: true });
    await find("school");
    click(/School 20/);
    await wait();
    expect(nameBox()).toHaveValue("School 20");
    expect(city()).toHaveValue("baku");
    expect(dialog().getByText("Tbilisi Avenue 5")).toBeInTheDocument();
    fireEvent.change(nameBox(), { target: { value: "School 20, back yard" } });
    click("Use this place");
    expect(chosen()).toEqual({
      kind: "own",
      name: "School 20, back yard",
      city: "baku",
      point: DETAIL.point,
      googlePlace: { id: "g1-now", ownSpot: false }, // the id of now, not the one of the search
      address: "Tbilisi Avenue 5",
    });
    expect(screen.getByText("Tbilisi Avenue 5, Baku")).toBeInTheDocument();
  });
  it("is one search for Google from the first letter to the pick, and then a new one", async () => {
    await open({ google: true });
    await find("sch");
    await find("school");
    click(/School 20/);
    await wait();
    const [first, second] = search().mock.calls.map(([asked]) => asked.session);
    expect(second).toBe(first);
    expect(get()).toHaveBeenCalledExactlyOnceWith("g1", first);
    click("Back");
    await find("schools");
    expect(search().mock.lastCall![0].session).not.toBe(first);
  });
  it("stays that place with a moved pin, but the spot is the organizer's", async () => {
    await open({ google: true });
    await find("school");
    click(/School 20/);
    await wait();
    click("Move the pin");
    const map = dialog().getByRole("button", { name: "Set this spot" });
    expect(map.dataset.start).toBe(JSON.stringify(DETAIL.point));
    fireEvent.click(map);
    click("Use this place");
    expect(chosen()).toMatchObject({
      name: "School 20",
      point: SPOT,
      googlePlace: { id: "g1-now", ownSpot: true },
    });
  });
  it("says when nothing is found or the search failed, and then takes the name", async () => {
    await open({ google: true });
    search().mockResolvedValue([]);
    await find("nowhere");
    expect(dialog().getByText("Nothing found there.")).toBeInTheDocument();
    expect(dialog().getByRole("button", { name: /Use "nowhere"/ })).toBeInTheDocument();
    search().mockRejectedValue(new Error("offline"));
    await find("nowhere else");
    expect(dialog().getByText("Search isn't available right now.")).toBeInTheDocument();
    expect(dialog().getByRole("button", { name: /Use "nowhere else"/ })).toBeInTheDocument();
  });
  it("takes a name too short to search for, but offers none before the first search", async () => {
    await open({ google: true });
    type("GZ");
    const offer = () => dialog().queryByRole("button", { name: /^Use "GZ"/ });
    expect(offer()).toBeNull();
    await wait(300);
    fireEvent.click(offer()!);
    expect(nameBox()).toHaveValue("GZ");
  });
  it("doesn't pull anyone back who went on while a place was opening", async () => {
    let answer!: (detail: typeof DETAIL) => void;
    get().mockReturnValue(new Promise((done) => (answer = done)));
    await open({ google: true });
    await find("school");
    click(/School 20/);
    click(/Put a pin on the map/);
    expect(title()).toHaveTextContent("Place the pin");
    answer(DETAIL);
    await wait();
    expect(title()).toHaveTextContent("Place the pin");
  });
  it("says when a place didn't load, and can be picked again", async () => {
    await open({ google: true });
    await find("school");
    get().mockRejectedValueOnce(new Error("offline"));
    click(/School 20/);
    await wait();
    expect(dialog().getByRole("alert")).toHaveTextContent("That place didn't load. Try again.");
    click(/School 20/);
    await wait();
    expect(title()).toHaveTextContent("Check the place");
  });
});

describe("a place chosen before", () => {
  const SAVED = { name: "Old quarry", city: "baku", point: SPOT, googlePlace: null };
  it("opens on its check, and Back returns to the form", async () => {
    await open({ initial: savedOwnPlace(SAVED) });
    expect(title()).toHaveTextContent("Check the place");
    expect(nameBox()).toHaveValue("Old quarry");
    click("Back");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
  it("can give way to another", async () => {
    await open({ initial: savedOwnPlace(SAVED) });
    click("Find another place");
    await wait();
    click(/Sahil Park/);
    expect(chosen()).toEqual({ kind: "venue", venue: SAHIL });
  });
});
