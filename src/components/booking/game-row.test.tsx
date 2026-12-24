// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { GameSummary } from "@/lib/booking/types";
import { GameRow } from "./game-row";

const NOW = "2026-05-01T08:00:00.000Z";
const hosted: GameSummary = {
  id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
  sport: "padel",
  title: "Padel Doubles",
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: "Port Baku Courts",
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
    role: "organizer",
    participationId: null,
    status: null,
    cancelledBy: null,
    change: null,
  },
  pendingCount: 1,
};

describe("GameRow", () => {
  it("shows a host the pending requests, or that there are none", () => {
    const { rerender } = render(<GameRow now={NOW} game={hosted} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", `/app/games/${hosted.id}`);
    expect(screen.getByText("Tue 2 Jun · 19:30 · Port Baku Courts")).toBeInTheDocument();
    expect(screen.getByText("1 pending request")).toBeInTheDocument();
    rerender(<GameRow now={NOW} game={{ ...hosted, pendingCount: 0 }} />);
    expect(screen.getByText("No pending requests.")).toBeInTheDocument(); // 2 confirmed
    rerender(<GameRow now={NOW} game={{ ...hosted, pendingCount: 0, confirmedCount: 1 }} />);
    expect(screen.getByText("No requests yet")).toBeInTheDocument();
  });
  it("says Cancelled for a cancelled game instead of the player's own status", () => {
    render(
      <GameRow
        now={NOW}
        game={{
          ...hosted,
          status: "cancelled",
          pendingCount: null,
          viewer: { ...hosted.viewer, role: "player", status: "approved" },
        }}
      />,
    );
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByText("Confirmed")).not.toBeInTheDocument();
  });
});
