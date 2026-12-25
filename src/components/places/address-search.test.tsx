// src/components/places/address-search.test.tsx
// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MapsProvider } from "@/components/map/maps-setup";
import { placesClient } from "@/lib/places/client";
import { venuesClient } from "@/lib/venues/client";
import { AddressSearch } from "./address-search";

vi.mock("@/lib/places/client", () => ({ placesClient: { search: vi.fn(), get: vi.fn() } }));
vi.mock("@/lib/venues/client", () => ({ venuesClient: { list: vi.fn() } }));

const onFound = vi.fn();
const show = (search: boolean) =>
  render(
    <MapsProvider setup={{ googleKey: null, search }}>
      <AddressSearch near={{ lat: 40.4, lng: 49.8 }} onFound={onFound} />
    </MapsProvider>,
  );
const wait = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => vi.useRealTimers());

it("is not there without place search", () => {
  const { container } = show(false);
  expect(container).toBeEmptyDOMElement();
});

it("finds the venue's own address: no other venues, no pin and no name alone", async () => {
  vi.mocked(placesClient.search).mockResolvedValue([
    { id: "p1", name: "Sahil Park", area: "Baku" },
  ]);
  const point = { lat: 40.38, lng: 49.85 };
  vi.mocked(placesClient.get).mockResolvedValue({
    id: "p1",
    address: "12 Shore Street",
    point,
    city: { key: "baku", name: "Baku" },
  });
  show(true);
  fireEvent.click(screen.getByRole("button", { name: "Find it on Google Maps" }));
  const dialog = within(screen.getByRole("dialog", { name: "Find your venue" }));
  expect(dialog.getAllByRole("button")).toHaveLength(1); // Back
  fireEvent.change(dialog.getByRole("textbox", { name: "Place or address" }), {
    target: { value: "sahil" },
  });
  await wait(300);
  fireEvent.click(dialog.getByRole("button", { name: /Sahil Park/ }));
  await wait();
  expect(onFound).toHaveBeenCalledExactlyOnceWith({
    name: "Sahil Park",
    address: "12 Shore Street",
    city: "baku",
    point,
    googlePlace: { id: "p1", ownSpot: false },
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(venuesClient.list).not.toHaveBeenCalled();
});
