// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readVenueFilters } from "@/lib/venues/filters";
import { VenuesFilterSheet } from "./venues-filter-sheet";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}));

const fetched = vi.fn();
beforeEach(() => {
  push.mockReset();
  fetched.mockReset();
  // jsdom has no showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.stubGlobal("fetch", (path: string) => {
    fetched(path);
    return Promise.resolve(Response.json({ total: 7 }));
  });
});

async function openAt(query: string) {
  const cities = [{ key: "baku", name: "Baku" }];
  render(<VenuesFilterSheet filters={readVenueFilters(new URLSearchParams(query), cities)} />);
  await tap(/^Filters/);
}
const tap = (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const slider = () => screen.getByRole("slider", { name: "Highest price" });
const slide = (value: number) =>
  act(async () => void fireEvent.change(slider(), { target: { value: String(value) } }));
const chosen = () =>
  screen.getAllByRole("button", { pressed: true }).map((button) => button.textContent);
const asked = () => fetched.mock.lastCall![0];

describe("VenuesFilterSheet", () => {
  it("starts with no price kind, any price and A to Z", async () => {
    await openAt("");
    expect(chosen()).toEqual(["A to Z"]);
    expect(slider()).toBeDisabled();
    expect(slider()).toHaveAttribute("aria-valuetext", "Any price");
    expect(screen.getByRole("button", { name: "Show 7 venues" })).toBeInTheDocument();
  });

  it("asks for a kind of price first, then the most it may be, and says it in words", async () => {
    await openAt("sport=padel&city=baku&q=sah");
    await tap("Per hour");
    expect(slider()).toBeEnabled();
    expect(slider()).toHaveAttribute("aria-valuetext", "Any price per hour");
    expect(asked()).toBe("/api/v1/venues/count?sport=padel&city=baku&q=sah&unit=hour");

    await slide(40);
    expect(slider()).toHaveAttribute("aria-valuetext", "Up to 40 ₼ per hour");
    expect(asked()).toBe("/api/v1/venues/count?sport=padel&city=baku&q=sah&unit=hour&maxPrice=40");

    await tap("Per visit");
    expect(chosen()).toEqual(["Per visit", "A to Z"]);
    expect(slider()).toHaveAttribute("aria-valuetext", "Up to 40 ₼ per visit");

    await slide(150); // the top end
    expect(slider()).toHaveAttribute("aria-valuetext", "Any price per visit");
    expect(asked()).toBe("/api/v1/venues/count?sport=padel&city=baku&q=sah&unit=visit");
  });

  it("goes from 5 to 150 in steps of 5", async () => {
    await openAt("unit=hour&maxPrice=5");
    expect(slider()).toHaveValue("5");
    expect(slider()).toHaveAttribute("min", "5");
    expect(slider()).toHaveAttribute("max", "150");
    expect(slider()).toHaveAttribute("step", "5");
  });

  it("turns the price off with a second tap, maximum included", async () => {
    await openAt("unit=hour&maxPrice=40");
    await tap("Per hour");
    expect(slider()).toBeDisabled();
    expect(asked()).toBe("/api/v1/venues/count");
  });

  it("applies everything together, and counts without the order", async () => {
    await openAt("sport=padel");
    await tap("Per hour");
    await slide(60);
    await tap("Has upcoming games");
    const before = asked();
    await tap("Lowest price");
    expect(asked()).toBe(before);
    expect(push).not.toHaveBeenCalled();
    await tap("Show 7 venues");
    expect(push).toHaveBeenCalledExactlyOnceWith(
      "/app/venues?sport=padel&unit=hour&maxPrice=60&games=1&sort=price",
    );
  });

  it("opens with what is on, and Reset clears the order too", async () => {
    await openAt("city=baku&unit=visit&maxPrice=15&games=1&sort=price");
    expect(chosen()).toEqual(["Per visit", "Has upcoming games", "Lowest price"]);
    expect(slider()).toHaveValue("15");
    await tap("Reset");
    expect(chosen()).toEqual(["A to Z"]);
    await tap("Show 7 venues");
    expect(push).toHaveBeenCalledExactlyOnceWith("/app/venues?city=baku");
  });

  it("keeps the order when it is tapped again", async () => {
    await openAt("sort=price");
    await tap("Lowest price");
    expect(chosen()).toEqual(["Lowest price"]);
  });

  it("says on the button how many are on, the order not among them", async () => {
    await openAt("unit=hour&maxPrice=40&games=1&sort=price");
    expect(screen.getByRole("button", { name: "Filters, 2 on" })).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByRole("group", { name: "Price" })).toBeVisible();
  });
});
