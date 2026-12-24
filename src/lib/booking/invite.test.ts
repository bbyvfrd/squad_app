import { describe, expect, it } from "vitest";
import { inviteState, inviteSummary, inviteText } from "./invite";

const NOW = "2026-05-01T08:00:00.000Z";
const game = {
  sport: "football" as const,
  title: "Tuesday Pickup",
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: "School yard",
  venue: null,
  city: { key: "ganja", name: "Ganja" },
};

describe("inviteText", () => {
  it("says what, when and where, in Baku time", () => {
    expect(inviteText(game, NOW)).toBe(
      "Tuesday Pickup · Football\nTue 2 Jun · 19:30\nSchool yard, Ganja\nRequest a spot on SQUAD:",
    );
  });
  it("leaves out a place that isn't set", () => {
    expect(inviteText({ ...game, locationText: null }, NOW).split("\n")).toHaveLength(3);
  });
});

it("inviteSummary fits on one line", () => {
  expect(inviteSummary({ ...game, endsAt: "2026-06-02T17:00:00.000Z" }, NOW)).toBe(
    "Football · Tuesday, 2 June, 19:30 to 21:00 · School yard, Ganja",
  );
});

it.each([
  [{ status: "open", started: false }, "open"],
  [{ status: "full", started: false }, "full"],
  [{ status: "open", started: true }, "started"],
  [{ status: "full", started: true }, "started"],
  [{ status: "cancelled", started: true }, "cancelled"],
] as const)("inviteState of %j is %s", (g, state) => {
  expect(inviteState(g)).toBe(state);
});
