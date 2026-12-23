// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listOpenGames } from "@/lib/booking/reads";
import { BookingError } from "@/lib/booking/errors";
import type { GameSummary } from "@/lib/booking/types";
import GamesPage from "./page";

vi.mock("@/lib/auth/guards", () => ({
  requirePlayer: vi.fn(async () => ({ id: "viewer", email: "viewer@example.com" })),
}));
vi.mock("@/lib/booking/reads", () => ({ listOpenGames: vi.fn() }));

const list = vi.mocked(listOpenGames);

const game = (n: number): GameSummary => ({
  id: `0198f1b2-7c3a-7d4e-8f00-00000000000${n}`,
  sport: "padel",
  title: `Game ${n}`,
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: null,
  venue: null,
  skillLevel: null,
  capacity: 4,
  confirmedCount: 1,
  spotsLeft: 3,
  status: "open",
  started: false,
  organizer: { id: "o", name: "Elvin" },
  going: [{ id: "o", name: "Elvin" }],
  viewer: { role: "player", participationId: null, status: null, cancelledBy: null },
  pendingCount: null,
});

async function show(params: { sport?: string | string[]; cursor?: string }) {
  render(await GamesPage({ searchParams: Promise.resolve(params) }));
}
const activeChip = () =>
  within(screen.getByRole("navigation", { name: "Filter by sport" }))
    .getAllByRole("link")
    .filter((a) => a.getAttribute("aria-current") === "page")
    .map((a) => a.getAttribute("href"));
const heading = () => screen.getByRole("heading", { level: 2 }).textContent;

beforeEach(() => {
  list.mockReset();
  list.mockResolvedValue({ items: [game(1), game(2)], nextCursor: null });
});

describe("GamesPage", () => {
  it.each([
    ["an unknown sport", "cricket"],
    ["a repeated sport", ["padel", "tennis"]],
  ])("falls back to All for %s", async (_, sport) => {
    await show({ sport });
    expect(activeChip()).toEqual(["/app/games"]);
    expect(list).toHaveBeenCalledExactlyOnceWith("viewer", { sport: undefined });
  });

  it("shows the first page, with its count, for a rejected cursor", async () => {
    list.mockRejectedValueOnce(new BookingError("INVALID_INPUT"));
    await show({ sport: "padel", cursor: "garbage" });
    expect(list).toHaveBeenLastCalledWith("viewer", { sport: "padel" });
    expect(heading()).toBe("2 open games");
  });

  it("rethrows any other error", async () => {
    const boom = new Error("db down");
    list.mockRejectedValueOnce(boom);
    await expect(show({ cursor: "abc" })).rejects.toBe(boom);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it("shows the first page when the cursor's page is empty", async () => {
    list.mockResolvedValueOnce({ items: [], nextCursor: null });
    await show({ sport: "padel", cursor: "past-the-end" });
    expect(list).toHaveBeenLastCalledWith("viewer", { sport: "padel" });
    expect(screen.getByRole("link", { name: /Game 1/ })).toBeInTheDocument();
    expect(heading()).toBe("2 open games");
  });

  it("counts a complete list, in the singular for one", async () => {
    list.mockResolvedValue({ items: [game(1)], nextCursor: null });
    await show({});
    expect(heading()).toBe("1 open game");
  });

  it("gives no number when there is a next page", async () => {
    list.mockResolvedValue({ items: [game(1), game(2)], nextCursor: "next" });
    await show({});
    expect(heading()).toBe("Open games");
    expect(screen.getByRole("link", { name: "Show more" })).toHaveAttribute(
      "href",
      "/app/games?cursor=next",
    );
  });

  it("gives no number on a later page, even the last one", async () => {
    await show({ cursor: "abc" });
    expect(heading()).toBe("Open games");
    expect(list).toHaveBeenCalledExactlyOnceWith("viewer", { sport: undefined, cursor: "abc" });
  });
});

describe("GamesPage empty title", () => {
  it.each([
    ["gym", "No open gym games yet"],
    ["padel", "No open padel games yet"],
  ])("names %s as it reads in a sentence", async (sport, title) => {
    list.mockResolvedValue({ items: [], nextCursor: null });
    await show({ sport });
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
  });
});
