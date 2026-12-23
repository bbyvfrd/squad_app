// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countOpenGames, listOpenGames } from "@/lib/booking/reads";
import { BookingError } from "@/lib/booking/errors";
import type { GameSummary } from "@/lib/booking/types";
import { toSearchParams, type PageParams } from "@/lib/ui/list-url";
import GamesPage from "./page";

let address = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => address,
}));
vi.mock("@/lib/auth/guards", () => ({
  requirePlayer: vi.fn(async () => ({ id: "viewer", email: "viewer@example.com" })),
}));
vi.mock("@/lib/booking/reads", () => ({ listOpenGames: vi.fn(), countOpenGames: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({
  listCities: vi.fn(async () => [
    { key: "baku", name: "Baku" },
    { key: "ganja", name: "Ganja" },
  ]),
}));

const NOW = new Date("2026-12-23T08:00:00.000Z"); // Wednesday noon in Baku
const list = vi.mocked(listOpenGames);
const counts = vi.mocked(countOpenGames);

const game = (n: number, startsAt = "2026-12-23T15:30:00.000Z"): GameSummary => ({
  id: `0198f1b2-7c3a-7d4e-8f00-00000000000${n}`,
  sport: "padel",
  title: `Game ${n}`,
  startsAt,
  endsAt: null,
  locationText: null,
  venue: null,
  city: null,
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
// 23 December to 5 January, every one with a game but the 25th
const DAYS = Array.from({ length: 14 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 11, 23 + i)).toISOString().slice(0, 10),
  count: i === 2 ? 0 : 1,
}));

async function show(params: PageParams) {
  address = toSearchParams(params);
  render(await GamesPage({ searchParams: Promise.resolve(params) }));
}
const rail = (name: string) => within(screen.getByRole("navigation", { name }));
const chosen = (name: string) =>
  rail(name)
    .getAllByRole("link")
    .filter((a) => a.getAttribute("aria-current"))
    .map((a) => a.getAttribute("aria-label") ?? a.textContent);
const hrefOf = (name: string | RegExp) => screen.getByRole("link", { name }).getAttribute("href");
const heading = () => screen.getByRole("heading", { level: 2 }).textContent;
const asked = () => list.mock.calls.map(([, q]) => q);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  // jsdom has no showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  list.mockReset();
  counts.mockReset();
  list.mockResolvedValue({ items: [game(1), game(2)], nextCursor: null });
  counts.mockResolvedValue({ total: 2, days: DAYS });
});
afterEach(() => vi.useRealTimers());

describe("the filters of Games", () => {
  it("asks the list and the counts for what the address says", async () => {
    await show({ sport: "padel", city: "ganja", day: "2026-12-26" });
    const q = { sport: "padel", city: "ganja", day: "2026-12-26" };
    expect(asked()).toEqual([q]);
    expect(counts.mock.calls.map(([asked]) => asked)).toEqual([q]);
    expect(chosen("Filter by sport")).toEqual([expect.stringContaining("Padel")]);
    expect(chosen("Filter by day")).toEqual(["Saturday, 26 December"]);
    expect(screen.getByRole("button", { name: "City: Ganja" })).toBeInTheDocument();
  });
  it.each([
    ["unknown", { sport: "cricket", city: "atlantis", day: "2026-12-22" }],
    ["repeated", { sport: ["padel", "gym"], city: ["baku", "baku"], day: ["a", "b"] }],
  ])("counts %s values as no filter", async (_, params) => {
    await show(params);
    expect(asked()).toEqual([{}]);
    expect(chosen("Filter by sport")).toEqual(["All"]);
    expect(chosen("Filter by day")).toEqual([]);
    expect(screen.getByRole("button", { name: "City: All cities" })).toBeInTheDocument();
  });
  it("keeps the others when one changes, and starts from the first page", async () => {
    await show({ sport: "padel", city: "baku", day: "2026-12-26", cursor: "abc" });
    expect(hrefOf("Tennis")).toBe("/app/games?city=baku&day=2026-12-26&sport=tennis");
    expect(hrefOf("Tomorrow")).toBe("/app/games?sport=padel&city=baku&day=2026-12-24");
  });
  it("goes back to all days from the chosen day", async () => {
    await show({ sport: "padel", day: "2026-12-26" });
    expect(hrefOf("Saturday, 26 December")).toBe("/app/games?sport=padel");
  });
  it("offers 14 days and says which have no games", async () => {
    await show({});
    const names = rail("Filter by day")
      .getAllByRole("link")
      .map((a) => a.getAttribute("aria-label"));
    expect(names).toHaveLength(14);
    expect(names.slice(0, 4)).toEqual([
      "Today",
      "Tomorrow",
      "Friday, 25 December, no games",
      "Saturday, 26 December",
    ]);
    expect(names[13]).toBe("Tuesday, 5 January 2027");
    expect(hrefOf("Friday, 25 December, no games")).toBe("/app/games?day=2026-12-25");
  });
});

describe("the list of Games", () => {
  it("is split by Baku day", async () => {
    list.mockResolvedValue({
      items: [
        game(1),
        game(2, "2026-12-25T20:30:00.000Z"), // 00:30 on Saturday
        game(3, "2026-12-26T15:00:00.000Z"),
        game(4, "2027-02-06T15:00:00.000Z"), // past the slider
      ],
      nextCursor: null,
    });
    await show({});
    const names = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(["Today", "Saturday, 26 December", "Saturday, 6 February 2027"]);
    const saturday = within(screen.getByRole("region", { name: "Saturday, 26 December" }));
    expect(saturday.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      `/app/games/${game(2).id}`,
      `/app/games/${game(3).id}`,
    ]);
  });

  it("says how many games there are in all, on every page", async () => {
    list.mockResolvedValue({ items: [game(1), game(2)], nextCursor: "next" });
    counts.mockResolvedValue({ total: 27, days: DAYS });
    await show({ city: "baku" });
    expect(heading()).toBe("27 open games");
    expect(screen.getByRole("status")).toHaveTextContent("27 open games");
    expect(hrefOf("Show more")).toBe("/app/games?city=baku&cursor=next");
  });
  it("uses the singular for one", async () => {
    list.mockResolvedValue({ items: [game(1)], nextCursor: null });
    counts.mockResolvedValue({ total: 1, days: DAYS });
    await show({});
    expect(heading()).toBe("1 open game");
  });

  it("shows the first page for a rejected cursor", async () => {
    list.mockRejectedValueOnce(new BookingError("INVALID_INPUT"));
    await show({ sport: "padel", cursor: "garbage" });
    expect(asked()).toEqual([{ sport: "padel", cursor: "garbage" }, { sport: "padel" }]);
    expect(screen.getByRole("link", { name: /Game 1/ })).toBeInTheDocument();
  });
  it("shows the first page when the cursor's page is empty", async () => {
    list.mockResolvedValueOnce({ items: [], nextCursor: null });
    await show({ sport: "padel", cursor: "past-the-end" });
    expect(asked().at(-1)).toEqual({ sport: "padel" });
    expect(screen.getByRole("link", { name: /Game 1/ })).toBeInTheDocument();
  });
  it("reads a later page once", async () => {
    await show({ cursor: "abc" });
    expect(asked()).toEqual([{ cursor: "abc" }]);
  });
  it("rethrows any other error", async () => {
    const boom = new Error("db down");
    list.mockRejectedValueOnce(boom);
    await expect(show({ cursor: "abc" })).rejects.toBe(boom);
    expect(list).toHaveBeenCalledTimes(1);
  });
});

describe("Games with nothing to show", () => {
  beforeEach(() => {
    list.mockResolvedValue({ items: [], nextCursor: null });
    counts.mockResolvedValue({ total: 0, days: DAYS.map((d) => ({ ...d, count: 0 })) });
  });
  it("offers Create game when there are no games at all", async () => {
    await show({});
    expect(heading()).toBe("No open games yet");
    expect(hrefOf("Create game")).toBe("/app/games/new");
    expect(screen.queryByRole("link", { name: "Clear filters" })).toBeNull();
  });
  it.each([{ sport: "gym" }, { city: "baku" }, { day: "2026-12-24" }])(
    "says No games match for %o, with a way to clear it and to create a game",
    async (params) => {
      await show(params);
      expect(heading()).toBe("No games match");
      expect(screen.getByRole("status")).toHaveTextContent("No games match");
      expect(hrefOf("Clear filters")).toBe("/app/games");
      expect(hrefOf("Create game")).toBe("/app/games/new");
    },
  );
});
