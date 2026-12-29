// src/app/(client)/app/venues/[id]/page.test.tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePlayer } from "@/lib/auth/guards";
import { listOpenGames } from "@/lib/booking/reads";
import type { GameSummary } from "@/lib/booking/types";
import { VenueError } from "@/lib/venues/errors";
import { getVenue } from "@/lib/venues/reads";
import VenueNotFound from "./not-found";
import VenuePage from "./page";

const NOT_FOUND = new Error("next: not found");
vi.mock("next/navigation", () => ({
  usePathname: () => `/app/venues/${ID}`,
  notFound: () => {
    throw NOT_FOUND;
  },
}));
vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "u1" })) }));
vi.mock("@/lib/venues/reads", () => ({ getVenue: vi.fn() }));
vi.mock("@/lib/booking/reads", () => ({ listOpenGames: vi.fn() }));

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const page = (id: string) => VenuePage({ params: Promise.resolve({ id }) });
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
const GAME: GameSummary = {
  id: "g1",
  sport: "football",
  title: "Tuesday Pickup",
  startsAt: "2099-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: "Sahil Park, 12 Shore Street, Sabail",
  venue: null,
  city: null,
  point: null,
  skillLevel: null,
  capacity: 14,
  confirmedCount: 1,
  spotsLeft: 13,
  status: "open",
  started: false,
  organizer: { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
  going: [{ id: "o", name: "Elvin", picture: "/avatars/any-1.svg" }],
  viewer: { role: "player", participationId: null, status: null, cancelledBy: null, change: null },
  pendingCount: null,
};

beforeEach(() => {
  vi.mocked(getVenue).mockReset();
  vi.mocked(listOpenGames).mockReset().mockResolvedValue({ items: [], nextCursor: null });
});

describe("VenuePage", () => {
  it("shows the venue to a signed in player", async () => {
    vi.mocked(getVenue).mockResolvedValue(VENUE);
    render(await page(ID));
    expect(screen.getByRole("heading", { name: "Sahil Park" })).toBeInTheDocument();
    expect(requirePlayer).toHaveBeenCalled();
    expect(getVenue).toHaveBeenCalledWith(ID);
  });
  it("lists the open games there, soonest first", async () => {
    vi.mocked(getVenue).mockResolvedValue(VENUE);
    vi.mocked(listOpenGames).mockResolvedValue({
      items: [GAME, { ...GAME, id: "g2", title: "Friday Fives" }],
      nextCursor: null,
    });
    render(await page(ID));
    expect(listOpenGames).toHaveBeenCalledWith("u1", { venue: ID });
    expect(screen.getByRole("heading", { name: "Open games here" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Tuesday Pickup/ })).toHaveAttribute(
      "href",
      "/app/games/g1",
    );
    expect(screen.getByRole("link", { name: /Friday Fives/ })).toBeInTheDocument();
    expect(screen.queryByText("Showing the first 20 games.")).not.toBeInTheDocument();
  });
  it("says when there is no game yet, and offers to create one here", async () => {
    vi.mocked(getVenue).mockResolvedValue(VENUE);
    render(await page(ID));
    expect(
      screen.getByText("No open games here yet. Be the first to get one going."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create game here" })).toHaveAttribute(
      "href",
      `/app/games/new?venue=${ID}`,
    );
  });
  it("says when there are more games than it shows", async () => {
    vi.mocked(getVenue).mockResolvedValue(VENUE);
    vi.mocked(listOpenGames).mockResolvedValue({ items: [GAME], nextCursor: "next" });
    render(await page(ID));
    expect(screen.getByText("Showing the first 20 games.")).toBeInTheDocument();
  });
  it("is not found for a malformed id, without touching the database", async () => {
    await expect(page("nope")).rejects.toBe(NOT_FOUND);
    expect(getVenue).not.toHaveBeenCalled();
  });
  it("is not found for an unknown or removed venue", async () => {
    vi.mocked(getVenue).mockRejectedValue(new VenueError("NOT_FOUND"));
    await expect(page(ID)).rejects.toBe(NOT_FOUND);
  });
  it("lets any other failure reach the error screen", async () => {
    const down = new Error("database down");
    vi.mocked(getVenue).mockRejectedValue(down);
    await expect(page(ID)).rejects.toBe(down);
  });
});

describe("VenueNotFound", () => {
  it("says so and leads back to the venues", () => {
    render(<VenueNotFound />);
    expect(screen.getByText("This venue is not available")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse venues" })).toHaveAttribute(
      "href",
      "/app/venues",
    );
  });
});
