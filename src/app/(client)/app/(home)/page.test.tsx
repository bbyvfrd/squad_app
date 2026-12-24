// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listMyGames, listOpenGames } from "@/lib/booking/reads";
import type { GameSummary } from "@/lib/booking/types";
import { countForBell } from "@/lib/notifications/reminders";
import Home from "./page";

vi.mock("@/lib/auth/guards", () => ({
  requirePlayer: vi.fn(async () => ({ id: "viewer", email: "viewer@example.com" })),
}));
vi.mock("@/lib/booking/reads", () => ({
  getDisplayName: vi.fn(async () => "Farid"),
  listMyGames: vi.fn(),
  listOpenGames: vi.fn(),
}));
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
  skillLevel: null,
  capacity: 4,
  confirmedCount: 2,
  spotsLeft: 2,
  status: "open",
  started: false,
  organizer: { id: "o", name: "Elvin" },
  going: [{ id: "o", name: "Elvin" }],
  viewer: { role: "player", participationId: "p", status: "approved", cancelledBy: null },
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
  it("asks for the two active rows", async () => {
    playing([played]);
    render(await Home());
    expect(mine).toHaveBeenCalledWith("viewer", {
      role: "playing",
      when: "upcoming",
      activeOnly: true,
      limit: 2,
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
