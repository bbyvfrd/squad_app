// src/components/venues/location-field.test.tsx
// @vitest-environment jsdom
// The location field of Create game and its picker (boards 53 and 54).
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Page, SportKey } from "@/lib/booking/types";
import { venuesClient } from "@/lib/venues/client";
import type { VenueSummary } from "@/lib/venues/types";
import { LocationField, type Place } from "./location-field";

vi.mock("@/lib/venues/client", () => ({ venuesClient: { list: vi.fn() } }));
const list = () => vi.mocked(venuesClient.list);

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
function venues(all: VenueSummary[], nextCursor: string | null = null) {
  list().mockImplementation(async ({ sport, q }) => {
    const match = all.filter(
      (v) =>
        (!sport || v.sports.includes(sport)) &&
        (!q || v.name.toLowerCase().includes(q.toLowerCase())),
    );
    return page(match, nextCursor);
  });
}

const onChange = vi.fn();
const outerSubmit = vi.fn();
function Field({ sport = null, initial = null }: { sport?: SportKey | null; initial?: Place }) {
  const [value, setValue] = useState<Place>(initial);
  return (
    // the picker must not submit the form the field is in
    <form
      onSubmit={(e) => {
        e.preventDefault();
        outerSubmit();
      }}
    >
      <LocationField
        value={value}
        sport={sport}
        onChange={(p) => {
          onChange(p);
          setValue(p);
        }}
      />
    </form>
  );
}

const wait = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
async function openPicker() {
  fireEvent.click(screen.getByRole("button", { name: /add a location/i }));
  await wait();
}
const sheet = () => within(screen.getByRole("dialog"));
const box = () => sheet().getByRole("textbox", { name: "Search venues or type a place" });
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const rows = () =>
  sheet()
    .queryAllByRole("button", { name: /Sabail/ })
    .map((b) => b.querySelector(".vv-name")?.textContent);
const groups = () =>
  sheet()
    .queryAllByRole("heading")
    .map((h) => h.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  // jsdom has no showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => vi.useRealTimers());

describe("LocationField", () => {
  it("asks for nothing until the picker is opened", () => {
    render(<Field />);
    expect(screen.getByRole("button", { name: /add a location/i })).toHaveAccessibleName(
      "Add a location Pick a venue or type any place",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(venuesClient.list).not.toHaveBeenCalled();
  });
  it("keeps the picker outside the form", async () => {
    venues([SAHIL]);
    render(<Field />);
    await openPicker();
    expect(box().closest("form")).toBeNull();
  });
  it("lists the chosen sport's venues first, then the others, none twice", async () => {
    venues([BREEZE, SAHIL, STONE]);
    render(<Field sport="football" />);
    await openPicker();
    expect(sheet().getByText(/SQUAD doesn't book venues/)).toBeInTheDocument();
    expect(groups()).toEqual(["Football venues", "Other venues"]);
    expect(rows()).toEqual(["Sahil Park", "Stone Court", "Breeze Hall"]);
  });
  it("lists one group when no sport is chosen", async () => {
    venues([BREEZE, SAHIL]);
    render(<Field />);
    await openPicker();
    expect(list()).toHaveBeenCalledTimes(1);
    expect(groups()).toEqual(["Venues"]);
  });
  it("has no empty group", async () => {
    venues([BREEZE]);
    render(<Field sport="football" />);
    await openPicker();
    expect(groups()).toEqual(["Other venues"]);
  });
  it("shows the chosen venue, and takes it away again", async () => {
    venues([SAHIL]);
    render(<Field />);
    await openPicker();
    fireEvent.click(sheet().getByRole("button", { name: /Sahil Park/ }));
    await wait();
    expect(onChange).toHaveBeenLastCalledWith({ kind: "venue", venue: SAHIL });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("12 Shore Street, Sabail, Baku")).toBeInTheDocument();
    expect(
      screen.getByText("SQUAD doesn't book venues. Arrange it with the venue directly."),
    ).toBeInTheDocument();
    const remove = screen.getByRole("button", { name: "Remove location" });
    expect(remove).toHaveFocus(); // the button that opened the picker is gone

    fireEvent.click(remove);
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole("button", { name: /add a location/i })).toHaveFocus();
  });
  it("waits 250 ms before it searches, then lists the matches without groups", async () => {
    venues([BREEZE, SAHIL]);
    render(<Field sport="football" />);
    await openPicker();
    list().mockClear();
    type("s");
    await wait(200);
    type("sah");
    await wait(249);
    expect(list()).not.toHaveBeenCalled();
    await wait(1);
    expect(list()).toHaveBeenCalledTimes(2);
    expect(list().mock.calls.map(([q]) => q)).toEqual([
      { sport: "football", q: "sah" },
      { q: "sah" },
    ]);
    expect(groups()).toEqual([]);
    expect(rows()).toEqual(["Sahil Park"]);
    expect(sheet().getByRole("button", { name: /Use "sah"/ })).toBeInTheDocument();
    expect(sheet().queryByText("No listed venue matches.")).not.toBeInTheDocument();
  });
  it("never replaces a later answer with a slow earlier one", async () => {
    venues([]);
    render(<Field />);
    await openPicker();
    let answerFirst: (p: Page<VenueSummary>) => void = () => {};
    list().mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)));
    type("sa");
    await wait(250);
    list().mockImplementationOnce(async () => page([STONE]));
    type("stone");
    await wait(250);
    await act(async () => answerFirst(page([SAHIL])));
    expect(rows()).toEqual(["Stone Court"]);
  });
  it("says when nothing matches, and takes the text as typed", async () => {
    venues([SAHIL]);
    render(<Field />);
    await openPicker();
    type("  School yard  ");
    expect(sheet().queryByText("No listed venue matches.")).not.toBeInTheDocument();
    await wait(250);
    expect(sheet().getByText("No listed venue matches.")).toBeInTheDocument();
    fireEvent.click(sheet().getByRole("button", { name: /Use "School yard"/ }));
    await wait();
    expect(onChange).toHaveBeenLastCalledWith({ kind: "typed", text: "School yard" });
    expect(screen.getByText("School yard")).toBeInTheDocument();
    expect(screen.getByText("Typed by you")).toBeInTheDocument();
    expect(screen.queryByText(/doesn't book venues/)).not.toBeInTheDocument();
  });
  it("says Venues didn't load, and a typed place still works", async () => {
    list().mockRejectedValue(new TypeError("offline"));
    render(<Field />);
    await openPicker();
    expect(sheet().getByText("Venues didn't load")).toBeInTheDocument();
    type("School yard");
    await wait(250);
    expect(sheet().getByText("Venues didn't load")).toBeInTheDocument();
    expect(sheet().queryByText("No listed venue matches.")).not.toBeInTheDocument();
    fireEvent.click(sheet().getByRole("button", { name: /Use "School yard"/ }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: "typed", text: "School yard" });
  });
  it("loads again on Try again", async () => {
    list().mockRejectedValue(new TypeError("offline"));
    render(<Field />);
    await openPicker();
    venues([SAHIL]);
    fireEvent.click(sheet().getByRole("button", { name: "Try again" }));
    await wait();
    expect(rows()).toEqual(["Sahil Park"]);
    expect(sheet().queryByText("Venues didn't load")).not.toBeInTheDocument();
  });
  it("does not submit the form on Enter in the search box", async () => {
    venues([SAHIL]);
    render(<Field />);
    await openPicker();
    type("sah");
    const enter = fireEvent.keyDown(box(), { key: "Enter" });
    expect(enter).toBe(false); // the browser's implicit submission is stopped
    expect(outerSubmit).not.toHaveBeenCalled();
    await wait(); // and Enter searches at once
    expect(list()).toHaveBeenLastCalledWith({ q: "sah" }, expect.any(AbortSignal));
  });
  it("uses a long place without sending it as a search", async () => {
    venues([SAHIL]);
    render(<Field />);
    await openPicker();
    expect(box()).toHaveAttribute("maxlength", "120");
    list().mockClear();
    const long = "a".repeat(81);
    type(long);
    await wait(250);
    expect(list()).not.toHaveBeenCalled();
    expect(rows()).toEqual([]);
    expect(sheet().queryByText("No listed venue matches.")).not.toBeInTheDocument();
    fireEvent.click(
      sheet().getByRole("button", { name: `Use "${long}" As typed, not a listed venue` }),
    );
    expect(onChange).toHaveBeenLastCalledWith({ kind: "typed", text: long });
  });
  it("says to search when there are more venues than it lists", async () => {
    venues([SAHIL], "next");
    render(<Field />);
    await openPicker();
    expect(sheet().getByText("Search to see more venues.")).toBeInTheDocument();
  });
  it("starts over when it is opened again", async () => {
    venues([SAHIL]);
    render(<Field />);
    await openPicker();
    type("sah");
    fireEvent.click(sheet().getByRole("button", { name: "Close" }));
    await openPicker();
    expect(box()).toHaveValue("");
  });
});
