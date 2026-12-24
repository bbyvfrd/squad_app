// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listMyGames } from "@/lib/booking/reads";
import type { GameSummary } from "@/lib/booking/types";
import MyGamesPage from "./page";

vi.mock("@/lib/auth/guards", () => ({
  requirePlayer: vi.fn(async () => ({ id: "viewer", email: "viewer@example.com" })),
}));
vi.mock("@/lib/booking/reads", () => ({ listMyGames: vi.fn() }));

const list = vi.mocked(listMyGames);

const game = (n: number, over: Partial<GameSummary> = {}): GameSummary => ({
  id: `0198f1b2-7c3a-7d4e-8f00-${String(n).padStart(12, "0")}`,
  sport: "padel",
  title: `Game ${n}`,
  startsAt: "2026-06-02T15:30:00.000Z",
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
  viewer: {
    role: "organizer",
    participationId: null,
    status: "approved",
    cancelledBy: null,
    change: null,
  },
  pendingCount: 0,
  ...over,
});
const playing = (n: number, status: "requested" | "approved" | "declined") =>
  game(n, {
    viewer: { role: "player", participationId: "p", status, cancelledBy: null, change: null },
    pendingCount: null,
  });

type Params = { role?: string | string[]; when?: string | string[] };
async function show(params: Params = {}) {
  render(await MyGamesPage({ searchParams: Promise.resolve(params) }));
}
const current = (nav: string) =>
  within(screen.getByRole("navigation", { name: nav }))
    .getAllByRole("link")
    .filter((a) => a.getAttribute("aria-current") === "page")
    .map((a) => a.textContent);
// the title followed by something other than a digit, so "Game 1" is not "Game 10"; its
// Play again button names it too
const card = (title: string) =>
  screen.getByRole("link", {
    name: (name) =>
      !name.startsWith("Play again") &&
      name.split(title).some((after, i) => i > 0 && !"0123456789".includes(after[0] ?? " ")),
  });

beforeEach(() => {
  list.mockReset();
  list.mockResolvedValue([]);
});

describe("MyGamesPage query", () => {
  it.each<[string, Params]>([
    ["nothing", {}],
    ["unknown values", { role: "coaching", when: "someday" }],
    ["repeated values", { role: ["playing", "hosting"], when: ["past", "past"] }],
  ])("is Hosting and Upcoming for %s", async (_, params) => {
    await show(params);
    expect(current("Hosting or playing")).toEqual(["Hosting"]);
    expect(current("Upcoming or past")).toEqual(["Upcoming"]);
    expect(list).toHaveBeenCalledExactlyOnceWith("viewer", {
      role: "hosting",
      when: "upcoming",
      limit: 51,
    });
  });

  it("reads what the URL asks for, and each link keeps the other choice", async () => {
    await show({ role: "playing", when: "past" });
    expect(list).toHaveBeenCalledExactlyOnceWith("viewer", {
      role: "playing",
      when: "past",
      limit: 51,
    });
    expect(current("Hosting or playing")).toEqual(["Playing"]);
    expect(current("Upcoming or past")).toEqual(["Past"]);
    expect(screen.getByRole("link", { name: "Hosting" })).toHaveAttribute(
      "href",
      "/app/my-games?role=hosting&when=past",
    );
    expect(screen.getByRole("link", { name: "Upcoming" })).toHaveAttribute(
      "href",
      "/app/my-games?role=playing&when=upcoming",
    );
    expect(screen.getByRole("heading", { level: 1, name: "My games" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/app");
  });
});

describe("MyGamesPage cards", () => {
  it("counts pending requests on upcoming hosting cards, or says there are none", async () => {
    list.mockResolvedValue([game(1, { pendingCount: 3 }), game(2)]);
    await show();
    expect(card("Game 1")).toHaveTextContent("Hosting");
    expect(card("Game 1")).toHaveTextContent("3 pending");
    expect(card("Game 1")).not.toHaveTextContent(/No (pending )?requests/);
    expect(card("Game 2")).toHaveTextContent("No requests yet");
  });

  it("says nothing about requests on a cancelled game", async () => {
    list.mockResolvedValue([game(1, { status: "cancelled", pendingCount: 2 })]);
    await show();
    expect(card("Game 1")).not.toHaveTextContent(/pending|No requests/i);
  });

  it("offers no requests or spots on a past hosting card", async () => {
    list.mockResolvedValue([game(1, { pendingCount: 2, started: true }), game(2)]);
    await show({ when: "past" });
    for (const title of ["Game 1", "Game 2"]) {
      expect(card(title)).toHaveClass("is-past");
      expect(card(title)).toHaveTextContent("Hosting");
      expect(card(title)).not.toHaveTextContent(/pending|No requests|spots left|Open/);
    }
  });

  it("offers to play a past hosted game again, also a cancelled one", async () => {
    list.mockResolvedValue([game(1, { started: true }), game(2, { status: "cancelled" })]);
    await show({ when: "past" });
    for (const n of [1, 2]) {
      expect(screen.getByRole("link", { name: `Play again Game ${n}` })).toHaveAttribute(
        "href",
        `/app/games/new?again=${game(n).id}`,
      );
    }
  });

  it.each<[string, Params]>([
    ["an upcoming game", {}],
    ["a game someone else hosted", { role: "playing", when: "past" }],
  ])("does not offer it for %s", async (_, params) => {
    list.mockResolvedValue([params.role ? playing(1, "approved") : game(1)]);
    await show(params);
    expect(card("Game 1")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /play again/i })).toBeNull();
  });

  it("badges the viewer's own status on playing cards", async () => {
    list.mockResolvedValue([
      playing(1, "requested"),
      playing(2, "approved"),
      playing(3, "declined"),
    ]);
    await show({ role: "playing" });
    expect(card("Game 1")).toHaveTextContent("Pending");
    expect(card("Game 2")).toHaveTextContent("Confirmed");
    expect(card("Game 3")).toHaveTextContent("Declined");
    expect(screen.queryByText(/No (pending )?requests/)).toBeNull();
  });
});

describe("MyGamesPage empty states", () => {
  it.each<[Params, string, string, [string, string] | null]>([
    [
      {},
      "You're not hosting any games",
      "Set a time, a place and a capacity. Players request spots, you approve them.",
      ["Create game", "/app/games/new"],
    ],
    [
      { role: "playing" },
      "No requests yet",
      "Find an open game and request a spot.",
      ["Browse games", "/app/games"],
    ],
    [{ when: "past" }, "No past games", "Games you hosted move here once they start.", null],
    [
      { role: "playing", when: "past" },
      "No past games",
      "Games you requested move here once they start.",
      null,
    ],
  ])("for %o says %s", async (params, title, sub, action) => {
    await show(params);
    expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    expect(screen.getByText(sub)).toBeInTheDocument();
    if (action) {
      expect(screen.getByRole("link", { name: action[0] })).toHaveAttribute("href", action[1]);
    } else {
      expect(screen.queryByRole("link", { name: /create game|browse games/i })).toBeNull();
    }
  });
});

describe("MyGamesPage with more than 50 games", () => {
  const games = (n: number) => Array.from({ length: n }, (_, i) => game(i + 1));

  it("shows 50 and says there are more", async () => {
    list.mockResolvedValue(games(51));
    await show();
    expect(screen.getAllByRole("link", { name: /Game \d+/ })).toHaveLength(50);
    expect(screen.getByText("Showing the first 50 games.")).toBeInTheDocument();
  });

  it("says nothing at exactly 50", async () => {
    list.mockResolvedValue(games(50));
    await show();
    expect(screen.getAllByRole("link", { name: /Game \d+/ })).toHaveLength(50);
    expect(screen.queryByText(/Showing the first/)).toBeNull();
  });
});
