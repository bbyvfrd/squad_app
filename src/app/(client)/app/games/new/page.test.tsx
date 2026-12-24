// src/app/(client)/app/games/new/page.test.tsx
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePlayer } from "@/lib/auth/guards";
import { getStartingCity } from "@/lib/booking/reads";
import { VenueError } from "@/lib/venues/errors";
import { getVenue, hasLiveVenues, listCities } from "@/lib/venues/reads";
import NewGamePage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "u1" })) }));
vi.mock("@/lib/booking/reads", () => ({ getStartingCity: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({
  getVenue: vi.fn(),
  hasLiveVenues: vi.fn(),
  listCities: vi.fn(),
}));

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const VENUE = {
  id: ID,
  name: "Sahil Park",
  sports: ["football" as const],
  city: { key: "baku", name: "Baku" },
  address: "12 Shore Street, Sabail",
  phone: "+994005550101",
  price: null,
  photo: null,
  description: null,
  updatedAt: "2026-05-28T09:00:00.000Z",
};
const GANJA = { key: "ganja", name: "Ganja" };
const page = async (venue?: string | string[]) =>
  render(await NewGamePage({ searchParams: Promise.resolve({ venue }) }));
const back = () => screen.getByRole("link", { name: "Back" });
const picker = () => screen.queryByRole("button", { name: /add a location/i });
const gone = "That venue was removed. Pick another or type a place.";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(hasLiveVenues).mockResolvedValue(true);
  vi.mocked(getVenue).mockResolvedValue(VENUE);
  vi.mocked(listCities).mockResolvedValue([VENUE.city, GANJA]);
  vi.mocked(getStartingCity).mockResolvedValue(GANJA);
});

describe("NewGamePage", () => {
  it("offers the venue picker while venues are listed", async () => {
    await page();
    expect(picker()).toBeInTheDocument();
    expect(back()).toHaveAttribute("href", "/app");
    expect(getVenue).not.toHaveBeenCalled();
  });
  it("has the plain text field while none is", async () => {
    vi.mocked(hasLiveVenues).mockResolvedValue(false);
    await page();
    expect(screen.getByRole("textbox", { name: /location/i })).toBeInTheDocument();
    expect(picker()).toBeNull();
  });
  it("still opens, with the plain field, when the check fails", async () => {
    vi.mocked(hasLiveVenues).mockRejectedValue(new Error("database down"));
    await page();
    expect(screen.getByRole("textbox", { name: /location/i })).toBeInTheDocument();
  });
  it("fills in the venue it was opened for, and goes back there", async () => {
    await page(ID);
    expect(requirePlayer).toHaveBeenCalled();
    expect(getVenue).toHaveBeenCalledWith(ID);
    expect(screen.getByText("12 Shore Street, Sabail, Baku")).toBeInTheDocument();
    expect(back()).toHaveAttribute("href", `/app/venues/${ID}`);
  });
  it("says when that venue was removed", async () => {
    vi.mocked(getVenue).mockRejectedValue(new VenueError("NOT_FOUND"));
    await page(ID);
    expect(screen.getByText(gone)).toBeInTheDocument();
    expect(picker()).toBeInTheDocument();
    expect(back()).toHaveAttribute("href", "/app");
  });
  describe("the city of a typed place", () => {
    const typePlace = async () => {
      vi.mocked(hasLiveVenues).mockResolvedValue(false);
      await page();
      fireEvent.change(screen.getByRole("textbox", { name: /location/i }), {
        target: { value: "School yard" },
      });
    };
    const city = () => screen.queryByRole("combobox", { name: /^City/ });
    it("starts as the one saved for this player", async () => {
      await typePlace();
      expect(getStartingCity).toHaveBeenCalledWith("u1");
      expect(city()).toHaveDisplayValue("Ganja");
    });
    it("is empty when the saved one can't be read", async () => {
      vi.mocked(getStartingCity).mockRejectedValue(new Error("database down"));
      await typePlace();
      expect(city()).toHaveDisplayValue("Not set");
    });
    it("is not asked when the cities can't be read", async () => {
      vi.mocked(listCities).mockRejectedValue(new Error("database down"));
      await typePlace();
      expect(city()).toBeNull();
      expect(screen.getByRole("button", { name: /create game/i })).toBeEnabled();
    });
  });
  it("ignores a malformed or repeated venue", async () => {
    await page("nope");
    expect(screen.queryByText(gone)).toBeNull();
    await page([ID, ID]);
    expect(getVenue).not.toHaveBeenCalled();
  });
});
