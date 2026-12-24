// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  countOpenGames,
  getStartingCity,
  listOpenGames,
  listOpenGamesOnMap,
} from "@/lib/booking/reads";
import { BookingError } from "@/lib/booking/errors";
import type { GameSummary } from "@/lib/booking/types";
import { toSearchParams, type PageParams } from "@/lib/ui/list-url";
import GamesPage from "./page";

let address = new URLSearchParams();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => address,
}));
vi.mock("@/lib/auth/guards", () => ({
  requirePlayer: vi.fn(async () => ({ id: "viewer", email: "viewer@example.com" })),
}));
vi.mock("@/lib/booking/reads", () => ({
  listOpenGames: vi.fn(),
  listOpenGamesOnMap: vi.fn(),
  countOpenGames: vi.fn(),
  getStartingCity: vi.fn(async () => ({ key: "baku", name: "Baku" })),
}));
const { GamesMap } = vi.hoisted(() => ({ GamesMap: vi.fn(() => "the map") })); // has its own tests
vi.mock("@/components/map/games-map", () => ({ GamesMap }));
vi.mock("@/lib/venues/reads", () => ({
  listCities: vi.fn(async () => [
    { key: "baku", name: "Baku", center: { lat: 40.4093, lng: 49.8671 } },
    { key: "ganja", name: "Ganja", center: null },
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
  point: null,
  skillLevel: null,
  capacity: 4,
  confirmedCount: 1,
  spotsLeft: 3,
  status: "open",
  started: false,
  organizer: { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
  going: [{ id: "o", name: "Elvin", picture: "/avatars/any-1.svg" }],
  viewer: { role: "player", participationId: null, status: null, cancelledBy: null, change: null },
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
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  push.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})), // the live count has its own tests
  );
  list.mockReset();
  vi.mocked(getStartingCity).mockClear();
  counts.mockReset();
  list.mockResolvedValue({ items: [game(1), game(2)], nextCursor: null });
  counts.mockResolvedValue({ total: 2, days: DAYS });
});
afterEach(() => vi.useRealTimers());

describe("the filters of Games", () => {
  it("asks the list and the counts for what the address says", async () => {
    const params = { sport: "padel", city: "ganja", day: "2026-12-26" };
    await show({ ...params, time: "evening,night", level: "amateur", spots: "1" });
    const q = { ...params, time: ["evening", "night"], level: ["amateur"], spots: true };
    expect(asked()).toEqual([q]);
    expect(counts.mock.calls.map(([, asked]) => asked)).toEqual([q]);
    expect(chosen("Filter by sport")).toEqual([expect.stringContaining("Padel")]);
    expect(chosen("Filter by day")).toEqual(["Saturday, 26 December"]);
    expect(screen.getByRole("button", { name: "City: Ganja" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filters, 3 on" })).toBeInTheDocument();
  });
  it.each([
    ["unknown", { sport: "cricket", city: "atlantis", day: "2026-12-22", time: "noon" }],
    ["repeated", { sport: ["padel", "gym"], city: ["baku", "baku"], day: ["a", "b"] }],
  ])("counts %s values as no filter", async (_, params) => {
    await show(params);
    expect(asked()).toEqual([{}]);
    expect(chosen("Filter by sport")).toEqual(["All"]);
    expect(chosen("Filter by day")).toEqual([]);
    expect(screen.getByRole("button", { name: "City: All cities" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
  });
  it("keeps the others when one changes, and starts from the first page", async () => {
    const rest = { time: "morning", level: "amateur", spots: "1", cursor: "abc" };
    await show({ sport: "padel", city: "baku", day: "2026-12-26", ...rest });
    const kept = "time=morning&level=amateur&spots=1";
    expect(hrefOf("Tennis")).toBe(`/app/games?sport=tennis&city=baku&day=2026-12-26&${kept}`);
    expect(hrefOf("Tomorrow")).toBe(`/app/games?sport=padel&city=baku&day=2026-12-24&${kept}`);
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

describe("the filter sheet of Games", () => {
  const button = (name: string | RegExp) => screen.getByRole("button", { name });
  const tap = (name: string | RegExp) => fireEvent.click(button(name));
  const on = () =>
    within(screen.getByRole("dialog"))
      .getAllByRole("button", { pressed: true })
      .map((b) => b.textContent);

  it("opens on what is on, and applies the changes together with the filters outside it", async () => {
    await show({ sport: "padel", day: "2026-12-26", time: "morning", spots: "1", cursor: "abc" });
    tap("Filters, 2 on");
    expect(on()).toEqual(["Morning06:00 to 12:00", "Has spots left"]);
    tap(/^Night/);
    tap("Advanced");
    tap("Beginner");
    tap("Has spots left");
    expect(push).not.toHaveBeenCalled();
    const query = "sport=padel&day=2026-12-26&time=morning%2Cnight&level=beginner%2Cadvanced";
    expect(vi.mocked(fetch).mock.lastCall![0]).toBe(`/api/v1/games/counts?${query}`);
    tap("Show games");
    expect(push).toHaveBeenCalledExactlyOnceWith(`/app/games?${query}`);
  });
  it("drops the changes when it is closed", async () => {
    await show({ time: "morning" });
    tap("Filters, 1 on");
    tap(/^Evening/);
    tap("Close");
    expect(push).not.toHaveBeenCalled();
    tap("Filters, 1 on");
    expect(on()).toEqual(["Morning06:00 to 12:00"]);
  });
  it("resets only what is in it", async () => {
    await show({ sport: "gym", city: "baku", time: "morning", level: "amateur", spots: "1" });
    tap("Filters, 3 on");
    tap("Reset");
    expect(screen.queryAllByRole("button", { pressed: true })).toEqual([]);
    tap("Show games");
    expect(push).toHaveBeenCalledExactlyOnceWith("/app/games?sport=gym&city=baku");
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

describe("Games on the map", () => {
  const onMap = vi.mocked(listOpenGamesOnMap);
  const CREATE = { name: "Create game" };
  beforeEach(() => {
    onMap.mockReset();
    onMap.mockResolvedValue([game(1)]);
    GamesMap.mockClear();
  });

  it("is one tap from the list, with the same filters", async () => {
    await show({ sport: "padel", city: "ganja", cursor: "abc" });
    expect(hrefOf("Show map")).toBe("/app/games?sport=padel&city=ganja&view=map");
    expect(getStartingCity).not.toHaveBeenCalled();
  });
  it("asks for what the address says, and starts in the player's city", async () => {
    await show({ view: "map", sport: "padel" });
    expect(list).not.toHaveBeenCalled();
    expect(onMap.mock.calls.map(([, q]) => q)).toEqual([{ sport: "padel" }]);
    expect(GamesMap).toHaveBeenCalledWith(
      {
        games: [game(1)],
        now: NOW.toISOString(),
        href: "/app/games?sport=padel&view=map",
        listHref: "/app/games?sport=padel",
        home: { lat: 40.4093, lng: 49.8671 },
      },
      undefined,
    );
    expect(hrefOf("Show list")).toBe("/app/games?sport=padel");
    expect(screen.queryByRole("link", CREATE)).toBeNull(); // the map has the room
  });
  it("stays a map when a filter changes", async () => {
    await show({ view: "map" });
    expect(hrefOf("Tennis")).toBe("/app/games?sport=tennis&view=map");
    expect(hrefOf("Tomorrow")).toBe("/app/games?day=2026-12-24&view=map");
  });
  it("says how many of the games have a pin", async () => {
    await show({ view: "map" });
    expect(heading()).toBe("2 open games");
    expect(screen.getByText("1 of 2 on the map")).toBeInTheDocument();
  });
  it("says so when none of them has", async () => {
    onMap.mockResolvedValue([]);
    await show({ view: "map", sport: "padel" });
    expect(screen.getByRole("heading", { name: "Not on the map yet" })).toBeInTheDocument();
    expect(GamesMap).not.toHaveBeenCalled();
    const lists = screen.getAllByRole("link", { name: "Show list" });
    expect(lists.map((a) => a.getAttribute("href"))).toEqual(
      Array(2).fill("/app/games?sport=padel"),
    );
    expect(screen.getByRole("link", CREATE)).toBeInTheDocument();
  });
  it("offers to clear the filters, and stays a map, when nothing matches", async () => {
    onMap.mockResolvedValue([]);
    counts.mockResolvedValue({ total: 0, days: DAYS });
    await show({ view: "map", sport: "gym" });
    expect(heading()).toBe("No games match");
    expect(hrefOf("Clear filters")).toBe("/app/games?view=map");
  });
  it("is the list for any other view", async () => {
    await show({ view: "globe" });
    expect(onMap).not.toHaveBeenCalled();
    expect(asked()).toEqual([{}]);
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
  it.each([
    { sport: "gym" },
    { city: "baku" },
    { day: "2026-12-24" },
    { time: "night" },
    { level: "amateur" },
    { spots: "1" },
  ])("says No games match for %o, with a way to clear it and to create a game", async (params) => {
    await show(params);
    expect(heading()).toBe("No games match");
    expect(screen.getByRole("status")).toHaveTextContent("No games match");
    expect(hrefOf("Clear filters")).toBe("/app/games");
    expect(hrefOf("Create game")).toBe("/app/games/new");
  });
});
