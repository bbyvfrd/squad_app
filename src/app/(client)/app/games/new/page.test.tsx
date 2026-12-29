// src/app/(client)/app/games/new/page.test.tsx
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePlayer } from "@/lib/auth/guards";
import { BookingError } from "@/lib/booking/errors";
import { getGameDetail, getStartingCity } from "@/lib/booking/reads";
import type { GameDetail } from "@/lib/booking/types";
import { VenueError } from "@/lib/venues/errors";
import { getVenue, hasLiveVenues, listCities } from "@/lib/venues/reads";
import NewGamePage from "./page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/app/games/new",
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "u1" })) }));
vi.mock("@/lib/booking/reads", () => ({ getGameDetail: vi.fn(), getStartingCity: vi.fn() }));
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
  photos: [],
  amenities: [],
  point: null,
  googlePlace: null,
  description: null,
  updatedAt: "2026-05-28T09:00:00.000Z",
};
const GANJA = { key: "ganja", name: "Ganja", center: null };
const page = async (venue?: string | string[]) =>
  render(await NewGamePage({ searchParams: Promise.resolve({ venue }) }));
const back = () => screen.getByRole("link", { name: "Back" });
const picker = () => screen.queryByRole("button", { name: /add a location/i });
const gone = "That venue was removed. Pick another or type a place.";

beforeEach(() => {
  // jsdom has no showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.clearAllMocks();
  vi.mocked(hasLiveVenues).mockResolvedValue(true);
  vi.mocked(getVenue).mockResolvedValue(VENUE);
  vi.mocked(listCities).mockResolvedValue([{ ...VENUE.city, center: null }, GANJA]);
  vi.mocked(getStartingCity).mockResolvedValue(GANJA);
});

describe("NewGamePage", () => {
  it("offers the venues while any is listed", async () => {
    await page();
    expect(picker()).toHaveAccessibleName("Add a location A venue, or any other place");
    expect(back()).toHaveAttribute("href", "/app");
    expect(getVenue).not.toHaveBeenCalled();
  });
  it("doesn't look for venues while none is listed, or when the check fails", async () => {
    vi.mocked(hasLiveVenues).mockResolvedValueOnce(false);
    await page();
    expect(picker()).toHaveAccessibleName("Add a location Any place, with a pin on the map");
    cleanup();
    vi.mocked(hasLiveVenues).mockRejectedValueOnce(new Error("database down"));
    await page();
    expect(picker()).toHaveAccessibleName("Add a location Any place, with a pin on the map");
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
      fireEvent.click(picker()!);
      fireEvent.change(screen.getByRole("textbox", { name: "Name of the place" }), {
        target: { value: "School yard" },
      });
      fireEvent.click(screen.getByRole("button", { name: /Use "School yard"/ }));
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
  describe("Play again", () => {
    const GAME = "0198f1b2-7c3a-7d4e-8f00-abcdef123456";
    const played: GameDetail = {
      id: GAME,
      sport: "padel",
      title: "Tuesday Pickup",
      startsAt: "2026-06-02T15:30:00.000Z",
      endsAt: "2026-06-02T17:00:00.000Z",
      locationText: "Sahil Park, 12 Shore Street, Sabail",
      venue: { id: ID, name: VENUE.name, address: VENUE.address, city: VENUE.city },
      city: VENUE.city,
      point: null,
      googlePlace: null,
      skillLevel: "advanced",
      capacity: 4,
      confirmedCount: 1,
      spotsLeft: 3,
      status: "open",
      started: true,
      organizer: { id: "u1", name: "Elvin", picture: "/avatars/any-1.svg" },
      going: [],
      viewer: {
        role: "organizer",
        participationId: null,
        status: "approved",
        cancelledBy: null,
        change: null,
      },
      pendingCount: 0,
      notes: "Bring water",
      roster: [],
      viewerLevel: null,
      waitlist: null,
    };
    const again = async (over: Partial<GameDetail> = {}) => {
      vi.mocked(getGameDetail).mockResolvedValue({ ...played, ...over });
      render(await NewGamePage({ searchParams: Promise.resolve({ again: GAME }) }));
    };
    const title = () => screen.getByLabelText(/title/i);

    it("fills in the game with a coming date, and goes back to it", async () => {
      await again();
      expect(getGameDetail).toHaveBeenCalledWith("u1", GAME);
      expect(screen.getByText(/^Copied from Tue 2 Jun/)).toBeInTheDocument();
      expect(title()).toHaveValue("Tuesday Pickup");
      const { value } = screen.getByLabelText<HTMLInputElement>(/^date/i);
      expect(new Date(value).getUTCDay()).toBe(2); // a Tuesday
      expect(Date.parse(value)).toBeGreaterThan(Date.now());
      expect(screen.getByLabelText(/start time/i)).toHaveValue("19:30");
      expect(screen.getByLabelText(/end time/i)).toHaveValue("21:00");
      expect(screen.getByLabelText(/notes/i)).toHaveValue("Bring water");
      for (const name of ["Padel", "Advanced"]) {
        expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
      }
      expect(getVenue).toHaveBeenCalledWith(ID);
      expect(screen.getByText("12 Shore Street, Sabail, Baku")).toBeInTheDocument();
      expect(back()).toHaveAttribute("href", `/app/games/${GAME}`);
    });
    it("keeps a typed place and its city, not the player's own", async () => {
      await again({ venue: null, locationText: "School yard" });
      expect(getVenue).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Change location" })).toHaveAccessibleDescription(
        /^School yard Baku/,
      );
    });
    it("ignores a game someone else organized", async () => {
      await again({ viewer: { ...played.viewer, role: "player" } });
      expect(title()).toHaveValue("");
      expect(screen.queryByText(/^Copied from/)).toBeNull();
      expect(back()).toHaveAttribute("href", "/app");
    });
    it("opens an empty form when the game is gone", async () => {
      vi.mocked(getGameDetail).mockRejectedValue(new BookingError("NOT_FOUND"));
      render(await NewGamePage({ searchParams: Promise.resolve({ again: GAME }) }));
      expect(title()).toHaveValue("");
    });
  });
  it("ignores a malformed or repeated venue", async () => {
    await page("nope");
    expect(screen.queryByText(gone)).toBeNull();
    await page([ID, ID]);
    expect(getVenue).not.toHaveBeenCalled();
  });
});
