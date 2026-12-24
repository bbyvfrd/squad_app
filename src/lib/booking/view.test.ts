// src/lib/booking/view.test.ts
import { describe, expect, it } from "vitest";
import type { GameDetail, Viewer } from "./types";
import { detailState, placeLine, viewerBadge } from "./view";

const player = (over: Partial<Viewer> = {}): Viewer => ({
  role: "player",
  participationId: null,
  status: null,
  cancelledBy: null,
  change: null,
  ...over,
});
const g = (over: Partial<Pick<GameDetail, "status" | "started" | "viewer">>) => ({
  status: "open" as const,
  started: false,
  viewer: player(),
  ...over,
});

describe("detailState", () => {
  it("maps every player state", () => {
    expect(detailState(g({}))).toBe("request");
    expect(detailState(g({ status: "full" }))).toBe("full");
    expect(detailState(g({ viewer: player({ status: "requested" }) }))).toBe("pending");
    expect(detailState(g({ status: "full", viewer: player({ status: "requested" }) }))).toBe(
      "waitlisted",
    );
    expect(detailState(g({ viewer: player({ status: "approved" }) }))).toBe("confirmed");
    expect(detailState(g({ viewer: player({ status: "declined" }) }))).toBe("declined");
    expect(detailState(g({ viewer: player({ status: "cancelled", cancelledBy: "player" }) }))).toBe(
      "cancelledByYou",
    );
    expect(
      detailState(g({ viewer: player({ status: "cancelled", cancelledBy: "organizer" }) })),
    ).toBe("removed");
    expect(
      detailState(
        g({ status: "full", viewer: player({ status: "cancelled", cancelledBy: "player" }) }),
      ),
    ).toBe("full");
  });
  it("lets cancelled and started override the player's own status", () => {
    expect(detailState(g({ status: "cancelled", viewer: player({ status: "approved" }) }))).toBe(
      "gameCancelled",
    );
    expect(detailState(g({ started: true, viewer: player({ status: "requested" }) }))).toBe(
      "started",
    );
  });
  it("maps the organizer's states", () => {
    const org = player({ role: "organizer", status: "approved" });
    expect(detailState(g({ viewer: org }))).toBe("orgActive");
    expect(detailState(g({ status: "full", viewer: org }))).toBe("orgActive");
    expect(detailState(g({ status: "cancelled", viewer: org }))).toBe("orgCancelled");
    expect(detailState(g({ started: true, viewer: org }))).toBe("orgStarted");
  });
});

describe("viewerBadge", () => {
  it("labels the viewer's relationship to a game", () => {
    expect(viewerBadge(g({ viewer: player({ role: "organizer" }) }))).toBe("hosting");
    expect(viewerBadge(g({ viewer: player() }))).toBeNull();
    expect(viewerBadge(g({ viewer: player({ status: "requested" }) }))).toBe("pending");
    expect(
      viewerBadge(g({ viewer: player({ status: "cancelled", cancelledBy: "organizer" }) })),
    ).toBe("removed");
  });
});

describe("placeLine", () => {
  const BAKU = { key: "baku", name: "Baku" };
  const at = (locationText: string | null, city: typeof BAKU | null = BAKU) =>
    placeLine({ locationText, venue: null, city });
  it("adds the city to a typed or saved place", () => {
    expect(at("School yard")).toBe("School yard, Baku");
    expect(at("School yard", null)).toBe("School yard");
    expect(at(null, null)).toBeNull();
  });
  it("does not say a city the organizer typed twice", () => {
    expect(at("School yard, baku")).toBe("School yard, baku");
    expect(at("Baku Street 5")).toBe("Baku Street 5, Baku");
  });
  it("leaves a listed venue's address as it is", () => {
    const venue = { id: "v1", name: "Sahil Park", address: "12 Shore Street", city: BAKU };
    const locationText = "Sahil Park, 12 Shore Street";
    expect(placeLine({ locationText, venue, city: BAKU })).toBe(locationText);
  });
});
