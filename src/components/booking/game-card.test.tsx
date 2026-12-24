// src/components/booking/game-card.test.tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { GameSummary } from "@/lib/booking/types";
import { GameCard } from "./game-card";

const NOW = "2026-05-01T08:00:00.000Z";
const base: GameSummary = {
  id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
  sport: "football",
  title: "Tuesday Pickup",
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: "2026-06-02T17:00:00.000Z",
  locationText: null,
  venue: null,
  city: null,
  point: null,
  skillLevel: null,
  capacity: 14,
  confirmedCount: 8,
  spotsLeft: 6,
  status: "open",
  started: false,
  organizer: { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
  going: [{ id: "o", name: "Elvin", picture: "/avatars/any-1.svg" }],
  viewer: { role: "player", participationId: null, status: null, cancelledBy: null, change: null },
  pendingCount: null,
};

describe("GameCard", () => {
  it("offers no spots on a cancelled game", () => {
    render(<GameCard now={NOW} game={{ ...base, status: "cancelled" }} />);
    expect(screen.queryByText(/spots left/)).toBeNull();
  });
  it("shows when, the unset location, all levels and spots", () => {
    render(<GameCard now={NOW} game={base} />);
    expect(screen.getByText("Tue 2 Jun · 19:30 to 21:00")).toBeInTheDocument();
    expect(screen.getByText("Location not set")).toBeInTheDocument();
    expect(screen.getByText("All levels")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", `/app/games/${base.id}`);
  });
  it("shows a typed place with its city", () => {
    const city = { key: "ganja", name: "Ganja" };
    render(<GameCard now={NOW} game={{ ...base, locationText: "School yard", city }} />);
    expect(screen.getByText("School yard, Ganja")).toBeInTheDocument();
  });
  it("badges the viewer: Hosting for the organizer, Removed after a removal", () => {
    const { rerender } = render(
      <GameCard
        now={NOW}
        game={{ ...base, viewer: { ...base.viewer, role: "organizer" }, pendingCount: 2 }}
      />,
    );
    expect(screen.getByText("Hosting")).toBeInTheDocument();
    rerender(
      <GameCard
        now={NOW}
        game={{
          ...base,
          viewer: { ...base.viewer, status: "cancelled", cancelledBy: "organizer" },
        }}
      />,
    );
    expect(screen.getByText("Removed")).toBeInTheDocument();
  });
  it("shows the player no status beside Cancelled, and keeps the host's badge", () => {
    const viewer = { ...base.viewer, status: "approved" as const };
    const { rerender } = render(
      <GameCard now={NOW} game={{ ...base, status: "cancelled", viewer }} />,
    );
    expect(screen.queryByText("Confirmed")).toBeNull();
    rerender(
      <GameCard
        now={NOW}
        game={{ ...base, status: "cancelled", viewer: { ...viewer, role: "organizer" } }}
      />,
    );
    expect(screen.getByText("Hosting")).toBeInTheDocument();
  });
  it("drops an unanswered request from a past card, but not an answer", () => {
    const as = (status: "requested" | "approved" | "declined") => ({
      ...base,
      viewer: { ...base.viewer, status },
    });
    const { rerender } = render(<GameCard now={NOW} game={as("requested")} past />);
    expect(screen.queryByText("Pending")).toBeNull();
    rerender(<GameCard now={NOW} game={as("approved")} past />);
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    rerender(<GameCard now={NOW} game={as("declined")} past />);
    expect(screen.getByText("Declined")).toBeInTheDocument();
  });
  it("names one going count, the real one, though only 3 people are listed", () => {
    const going = ["Elvin", "Aydan", "Nicat"].map((name) => ({
      id: name,
      name,
      picture: "/avatars/any-1.svg",
    }));
    render(<GameCard now={NOW} game={{ ...base, going }} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAccessibleName(/8 going/);
    expect(link).not.toHaveAccessibleName(/3 going/);
  });
  it("tells a host with nothing pending whether anyone ever joined", () => {
    const hosted = { ...base, viewer: { ...base.viewer, role: "organizer" as const } };
    const { rerender } = render(<GameCard now={NOW} game={hosted} requests />);
    expect(screen.getByText("No pending requests.")).toBeInTheDocument(); // 8 confirmed
    rerender(<GameCard now={NOW} game={{ ...hosted, confirmedCount: 1 }} requests />);
    expect(screen.getByText("No requests yet")).toBeInTheDocument();
  });
});
