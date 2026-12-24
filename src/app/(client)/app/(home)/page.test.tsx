// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getNextGame, getStartingCity, listMyGames, listOpenGames } from "@/lib/booking/reads";
import type { GameSummary } from "@/lib/booking/types";
import { countForBell } from "@/lib/notifications/reminders";
import { listVenues } from "@/lib/venues/reads";
import type { VenueSummary } from "@/lib/venues/types";
import Home from "./page";

vi.mock("@/lib/auth/guards", () => ({
  requirePlayer: vi.fn(async () => ({ id: "viewer", email: "viewer@example.com" })),
}));
vi.mock("@/lib/booking/reads", () => ({
  getDisplayName: vi.fn(async () => "Farid"),
  listMyGames: vi.fn(),
  listOpenGames: vi.fn(),
  getNextGame: vi.fn(),
  getStartingCity: vi.fn(),
}));
vi.mock("@/lib/venues/reads", () => ({ listVenues: vi.fn() }));
vi.mock("@/lib/notifications/reminders", () => ({ countForBell: vi.fn(async () => 0) }));

const mine = vi.mocked(listMyGames);

const played: GameSummary = {
  id: "0198f1b2-7c3a-7d4e-8f00-000000000001",
  sport: "padel",
  title: "Padel Doubles",
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: null,
  venue: null,
  city: null,
  point: null,
  skillLevel: null,
  capacity: 4,
  confirmedCount: 2,
  spotsLeft: 2,
  status: "open",
  started: false,
  organizer: { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
  going: [{ id: "o", name: "Elvin", picture: "/avatars/any-1.svg" }],
  viewer: {
    role: "player",
    participationId: "p",
    status: "approved",
    cancelledBy: null,
    change: null,
  },
  pendingCount: null,
};

// What the player has: `active` is what the activeOnly read returns, `all` the plain one.
function playing(active: GameSummary[], all: GameSummary[] = active) {
  mine.mockImplementation(async (_, q) =>
    q.role === "hosting" ? [] : q.activeOnly ? active : all,
  );
}
const seeAll = () => screen.queryByRole("link", { name: "See all: Playing" });
const newUser = () => screen.queryByRole("heading", { name: "No games yet" });

beforeEach(() => {
  mine.mockReset();
  vi.mocked(listOpenGames).mockResolvedValue({ items: [], nextCursor: null });
  vi.mocked(getNextGame).mockResolvedValue(null);
  vi.mocked(getStartingCity).mockResolvedValue(null);
  vi.mocked(listVenues).mockReset().mockResolvedValue({ items: [], nextCursor: null });
});

describe("Home, head", () => {
  it("greets the player and leaves the account to Profile", async () => {
    playing([]);
    render(await Home());
    expect(screen.getByRole("heading", { level: 1, name: "Hi, Farid" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Account" })).toBeNull();
  });
});

describe("Home, bell", () => {
  const bell = (name: string) => screen.getByRole("link", { name });

  it("leads to the notifications and says how many are new", async () => {
    playing([]);
    const { unmount } = render(await Home());
    expect(bell("Notifications")).toHaveAttribute("href", "/app/notifications");
    unmount();

    vi.mocked(countForBell).mockResolvedValueOnce(12);
    render(await Home());
    expect(bell("Notifications, 12 new")).toBeInTheDocument();
    expect(screen.getByText("9+")).toBeInTheDocument();
  });
});

describe("Home, search", () => {
  it("leads to the search screen", async () => {
    playing([]);
    render(await Home());
    expect(screen.getByRole("link", { name: "Search games, venues and sports" })).toHaveAttribute(
      "href",
      "/app/search",
    );
  });
});

describe("Home, Playing", () => {
  it("asks for the active games, one more than the two rows", async () => {
    playing([played]);
    render(await Home());
    expect(mine).toHaveBeenCalledWith("viewer", {
      role: "playing",
      when: "upcoming",
      activeOnly: true,
      limit: 3,
    });
    expect(screen.getByRole("link", { name: /Padel Doubles/ })).toBeInTheDocument();
    expect(seeAll()).toHaveAttribute("href", "/app/my-games?role=playing");
  });

  it("keeps See all when every game was left or declined, with no rows", async () => {
    playing([], [played]);
    render(await Home());
    expect(seeAll()).toHaveAttribute("href", "/app/my-games?role=playing");
    expect(screen.getByText("No pending or confirmed spots.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Padel Doubles/ })).toBeNull();
    expect(newUser()).toBeNull();
  });

  it("is the new user screen with no games at all", async () => {
    playing([]);
    render(await Home());
    expect(newUser()).toBeInTheDocument();
    expect(seeAll()).toBeNull();
  });
});

describe("Home, next game", () => {
  const second = { ...played, id: "0198f1b2-7c3a-7d4e-8f00-000000000002", title: "Padel Singles" };

  it("leads with it, and does not list it again", async () => {
    playing([played, second]);
    vi.mocked(getNextGame).mockResolvedValue(played);
    render(await Home());
    expect(screen.getByRole("heading", { name: "Your next game" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Padel Doubles/ })).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Padel Singles/ })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "See all: Playing" })).toHaveLength(1);
  });

  it("takes over See all when it is the only game", async () => {
    playing([played]);
    vi.mocked(getNextGame).mockResolvedValue(played);
    render(await Home());
    expect(screen.queryByRole("heading", { name: "Playing" })).toBeNull();
    expect(seeAll()).toHaveAttribute("href", "/app/my-games?role=playing");
  });

  it("is not there while a request is only pending", async () => {
    playing([{ ...played, viewer: { ...played.viewer, status: "requested" } }]);
    render(await Home());
    expect(screen.queryByRole("heading", { name: "Your next game" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Playing" })).toBeInTheDocument();
  });
});

describe("Home, venues", () => {
  const baku = { key: "baku", name: "Baku" };
  const venue: VenueSummary = {
    id: "0198f1b2-7c3a-7d4e-8f00-00000000000a",
    name: "Test Arena",
    sports: ["football", "padel", "tennis"],
    city: baku,
    address: "1 Test Street",
    price: null,
    photo: null,
    point: null,
  };
  const found = { items: [venue], nextCursor: null };

  it("shows the ones in the player's city, and leads to all of them", async () => {
    playing([]);
    vi.mocked(getStartingCity).mockResolvedValue(baku);
    vi.mocked(listVenues).mockResolvedValue(found);
    render(await Home());
    expect(screen.getByRole("heading", { name: "Venues in Baku" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Test Arena/ })).toHaveAttribute(
      "href",
      `/app/venues/${venue.id}`,
    );
    expect(screen.getByRole("link", { name: "See all: Venues in Baku" })).toHaveAttribute(
      "href",
      "/app/venues?city=baku",
    );
  });

  it("falls back to every city when theirs has none, and names each one's", async () => {
    playing([]);
    vi.mocked(getStartingCity).mockResolvedValue({ key: "ganja", name: "Ganja" });
    vi.mocked(listVenues).mockImplementation(async (q) =>
      q.city ? { items: [], nextCursor: null } : found,
    );
    render(await Home());
    expect(screen.getByRole("heading", { name: "Venues" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Test Arena.*Baku/ })).toBeInTheDocument();
  });

  it("leaves the section out while no venue is listed", async () => {
    playing([]);
    render(await Home());
    expect(screen.queryByRole("heading", { name: /Venues/ })).toBeNull();
  });
});

describe("Home, sports", () => {
  it("says Gym, which fits its tile on one line", async () => {
    playing([]);
    render(await Home());
    const sports = within(screen.getByRole("navigation", { name: "Browse by sport" }));
    expect(sports.getByText("Gym")).toBeInTheDocument();
    expect(sports.getByRole("link", { name: "Gym" })).toHaveAttribute(
      "href",
      "/app/games?sport=gym",
    );
  });
});
