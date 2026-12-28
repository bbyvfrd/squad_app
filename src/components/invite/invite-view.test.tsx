// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { GameInvite } from "@/lib/booking/types";
import { InviteView, type InviteViewer } from "./invite-view";

const game: GameInvite = {
  id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
  sport: "football",
  title: "Tuesday Pickup",
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: "School yard",
  venue: null,
  city: { key: "ganja", name: "Ganja" },
  skillLevel: null,
  capacity: 14,
  confirmedCount: 8,
  spotsLeft: 6,
  status: "open",
  started: false,
  organizerFirstName: "Elvin",
};
const show = (over: Partial<GameInvite> = {}, viewer: InviteViewer = "visitor") =>
  render(<InviteView game={{ ...game, ...over }} viewer={viewer} now="2026-05-01T08:00:00.000Z" />);
const links = () =>
  screen
    .getAllByRole("link")
    .slice(1) // the brand
    .map((a) => [a.textContent, a.getAttribute("href")]);
const NEXT = `?next=%2Fapp%2Fgames%2F${game.id}`;

describe("InviteView", () => {
  it("shows the game, and brings a visitor back to it", () => {
    show();
    expect(screen.getByRole("heading", { name: "Tuesday Pickup" })).toBeInTheDocument();
    for (const text of ["Game by Elvin", "Tuesday, 2 June", "19:30", "School yard", "Ganja"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByText("6 spots left")).toBeInTheDocument();
    expect(links()).toEqual([
      ["Request a spot", `/signup${NEXT}`],
      ["I have an account", `/signin${NEXT}`],
    ]);
  });

  it("sends an account that has not chosen yet through that step", () => {
    show({}, "undecided");
    expect(links()).toEqual([["Request a spot", `/intent${NEXT}`]]);
  });

  it("offers a venue account nothing to join", () => {
    show({}, "venue");
    expect(links()).toEqual([]);
    expect(screen.getByText(/signed in as a venue/)).toBeInTheDocument();
  });

  it("offers the waitlist of a full game", () => {
    show({ status: "full", confirmedCount: 14, spotsLeft: 0 });
    expect(screen.getByText("This game is full")).toBeInTheDocument();
    expect(links()[0]?.[0]).toBe("Join the waitlist");
    expect(links()[0]?.[1]).toMatch(/^\/signup\?next=%2Fapp%2Fgames%2F/);
  });

  it.each([
    [{ status: "cancelled" }, "This game was cancelled"],
    [{ started: true }, "This game has started"],
  ] as const)("offers other games when it can't be joined: %j", (over, notice) => {
    show(over);
    expect(screen.getByText(notice)).toBeInTheDocument();
    expect(screen.queryByText("Open")).toBeNull();
    expect(links()).toEqual([["Find another game", "/signup?next=%2Fapp%2Fgames"]]);
  });
});
