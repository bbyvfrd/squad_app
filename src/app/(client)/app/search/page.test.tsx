// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listOpenGames } from "@/lib/booking/reads";
import type { GameSummary } from "@/lib/booking/types";
import { listVenues } from "@/lib/venues/reads";
import type { VenueSummary } from "@/lib/venues/types";
import SearchPage from "./page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/app/search",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "viewer" })) }));
vi.mock("@/lib/booking/reads", () => ({ listOpenGames: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({ listVenues: vi.fn() }));

const game = (n: number): GameSummary => ({
  id: `g${n}`,
  sport: "football",
  title: `Game ${n}`,
  startsAt: "2099-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: null,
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
});
const venue = (n: number): VenueSummary => ({
  id: `v${n}`,
  name: `Venue ${n}`,
  sports: ["football"],
  city: { key: "baku", name: "Baku" },
  address: "12 Shore Street",
  price: null,
  photo: null,
  point: null,
});
const some = <T,>(make: (n: number) => T, n: number) =>
  Array.from({ length: n }, (_, i) => make(i));
function found(games: number, venues: number, more: { games?: boolean; venues?: boolean } = {}) {
  vi.mocked(listOpenGames).mockResolvedValue({
    items: some(game, games),
    nextCursor: more.games ? "next" : null,
  });
  vi.mocked(listVenues).mockResolvedValue({
    items: some(venue, venues),
    nextCursor: more.venues ? "next" : null,
  });
}
const show = async (searchParams: Record<string, string | string[]>) =>
  render(await SearchPage({ searchParams: Promise.resolve(searchParams) }));
const group = (name: string) => within(screen.getByRole("region", { name }));
const status = () => screen.getByRole("status").textContent;

beforeEach(() => {
  vi.mocked(listOpenGames).mockReset();
  vi.mocked(listVenues).mockReset();
});

describe("Search, before typing", () => {
  it("offers the eight sports, says people are not searchable, and reads nothing", async () => {
    await show({ q: " " });
    const sports = within(screen.getByRole("navigation", { name: "Browse by sport" }));
    expect(sports.getAllByRole("link")).toHaveLength(8);
    expect(sports.getByRole("link", { name: "Padel" })).toHaveAttribute(
      "href",
      "/app/games?sport=padel",
    );
    expect(screen.getByText(/People can't be searched/)).toBeInTheDocument();
    expect(listOpenGames).not.toHaveBeenCalled();
    expect(listVenues).not.toHaveBeenCalled();
  });
});

describe("Search results", () => {
  it("asks both lists for the same text, five each", async () => {
    found(1, 2);
    await show({ q: " genclik " });
    expect(listOpenGames).toHaveBeenCalledWith("viewer", { q: "genclik", limit: 5 });
    expect(listVenues).toHaveBeenCalledWith({ q: "genclik", limit: 5 });
    expect(group("Games").getByRole("link", { name: /Game 0/ })).toHaveAttribute(
      "href",
      "/app/games/g0",
    );
    expect(group("Venues").getAllByRole("link")).toHaveLength(2);
    expect(group("Venues").getByRole("link", { name: /Venue 1/ })).toHaveAttribute(
      "href",
      "/app/venues/v1",
    );
    expect(screen.queryByRole("link", { name: /Show more/ })).toBeNull();
    expect(status()).toBe("1 game and 2 venues");
  });
  it("shows five more of one group and keeps the other as it is", async () => {
    found(5, 10, { games: true, venues: true });
    await show({ q: "a&b", venues: "10" });
    expect(listOpenGames).toHaveBeenCalledWith("viewer", { q: "a&b", limit: 5 });
    expect(listVenues).toHaveBeenCalledWith({ q: "a&b", limit: 10 });
    expect(screen.getByRole("link", { name: "Show more games" })).toHaveAttribute(
      "href",
      "/app/search?q=a%26b&games=10&venues=10",
    );
    expect(screen.getByRole("link", { name: "Show more venues" })).toHaveAttribute(
      "href",
      "/app/search?q=a%26b&venues=15",
    );
    expect(status()).toBe("First 5 games and first 10 venues");
  });
  it("moves the focus to the first new result", async () => {
    found(5, 0, { games: true });
    const { rerender } = await show({ q: "a" });
    fireEvent.click(screen.getByRole("link", { name: "Show more games" }));
    found(7, 0);
    rerender(await SearchPage({ searchParams: Promise.resolve({ q: "a", games: "10" }) }));
    expect(screen.getByRole("link", { name: /Game 5/ })).toHaveFocus();
  });
  it("asks for a longer text at 50", async () => {
    found(50, 0, { games: true });
    await show({ q: "a", games: "50" });
    expect(screen.queryByRole("link", { name: /Show more/ })).toBeNull();
    expect(screen.getByText(/Showing the first 50 games/)).toBeInTheDocument();
  });
  it("leaves out a group with nothing in it", async () => {
    found(0, 1);
    await show({ q: "sahil" });
    expect(screen.queryByRole("region", { name: "Games" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Create game" })).toBeNull();
    expect(status()).toBe("1 venue");
  });
  it("offers a sport by its name, also when no game or venue has it", async () => {
    found(0, 0);
    await show({ q: "pade" });
    expect(group("Sports").getByRole("link", { name: /Padel/ })).toHaveAttribute(
      "href",
      "/app/games?sport=padel",
    );
    expect(screen.getByText(/No games or venues are called/)).toBeInTheDocument();
    expect(status()).toBe("1 sport");
  });
  it("offers Create game when nothing matches, and says people are not searchable", async () => {
    found(0, 0);
    await show({ q: "Elvin" });
    expect(screen.getByRole("heading", { name: "Nothing found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create game" })).toHaveAttribute(
      "href",
      "/app/games/new",
    );
    expect(screen.getByText(/People can't be searched/)).toBeInTheDocument();
    expect(status()).toBe("Nothing found");
  });
});
