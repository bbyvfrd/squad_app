import { describe, expect, it } from "vitest";
import { BookingError } from "./errors";
import {
  checkAction,
  checkCancelGame,
  checkEditGame,
  checkRequest,
  checkSchedule,
  displayStatus,
  hasStarted,
  spotsLeft,
  type GameFacts,
  type ParticipationFacts,
} from "./rules";

const NOW = new Date("2026-06-01T12:00:00.000Z");
const START = new Date("2026-06-02T15:30:00.000Z");
const ORG = "org-1";
const P1 = "player-1";

function game(over: Partial<GameFacts> = {}): GameFacts {
  return {
    organizerId: ORG,
    status: "open",
    startsAt: START,
    capacity: 4,
    confirmedCount: 1,
    ...over,
  };
}
function part(over: Partial<ParticipationFacts> = {}): ParticipationFacts {
  return { playerId: P1, status: "requested", cancelledBy: null, ...over };
}
function codeOf(fn: () => unknown): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return e instanceof BookingError ? e.code : "NOT_A_BOOKING_ERROR";
  }
}

describe("derived values", () => {
  it("derives open, full and cancelled", () => {
    expect(displayStatus(game())).toBe("open");
    expect(displayStatus(game({ confirmedCount: 4 }))).toBe("full");
    expect(displayStatus(game({ status: "cancelled", confirmedCount: 4 }))).toBe("cancelled");
  });
  it("never reports negative spots", () => {
    expect(spotsLeft(game({ confirmedCount: 1 }))).toBe(3);
    expect(spotsLeft(game({ confirmedCount: 5 }))).toBe(0);
  });
  it("treats the start instant as started", () => {
    expect(hasStarted(START, new Date(START.getTime() - 1))).toBe(false);
    expect(hasStarted(START, START)).toBe(true);
  });
});

describe("checkRequest", () => {
  it("allows a first request on an open game with spots", () => {
    expect(codeOf(() => checkRequest(game(), null, P1, NOW))).toBeNull();
  });
  it("blocks the organizer from requesting their own game", () => {
    expect(codeOf(() => checkRequest(game(), null, ORG, NOW))).toBe("OWN_GAME");
  });
  it("blocks cancelled and started games", () => {
    expect(codeOf(() => checkRequest(game({ status: "cancelled" }), null, P1, NOW))).toBe(
      "GAME_CANCELLED",
    );
    expect(codeOf(() => checkRequest(game(), null, P1, START))).toBe("GAME_STARTED");
  });
  it("blocks a duplicate while pending or confirmed", () => {
    expect(codeOf(() => checkRequest(game(), part(), P1, NOW))).toBe("ALREADY_REQUESTED");
    expect(codeOf(() => checkRequest(game(), part({ status: "approved" }), P1, NOW))).toBe(
      "ALREADY_REQUESTED",
    );
  });
  it("never reopens after a decline or a removal", () => {
    expect(codeOf(() => checkRequest(game(), part({ status: "declined" }), P1, NOW))).toBe(
      "REQUEST_CLOSED",
    );
    expect(
      codeOf(() =>
        checkRequest(game(), part({ status: "cancelled", cancelledBy: "organizer" }), P1, NOW),
      ),
    ).toBe("REQUEST_CLOSED");
  });
  it("reopens after the player's own cancel", () => {
    expect(
      codeOf(() =>
        checkRequest(game(), part({ status: "cancelled", cancelledBy: "player" }), P1, NOW),
      ),
    ).toBeNull();
  });
  it("lets a player wait for a spot in a full game", () => {
    expect(codeOf(() => checkRequest(game({ confirmedCount: 4 }), null, P1, NOW))).toBeNull();
  });
});

describe("checkAction", () => {
  it("lets the organizer approve, decline and remove", () => {
    expect(checkAction("approve", game(), part(), ORG, NOW)).toEqual({
      status: "approved",
      cancelledBy: null,
    });
    expect(checkAction("decline", game(), part(), ORG, NOW)).toEqual({
      status: "declined",
      cancelledBy: null,
    });
    expect(checkAction("remove", game(), part({ status: "approved" }), ORG, NOW)).toEqual({
      status: "cancelled",
      cancelledBy: "organizer",
    });
  });
  it("lets the player cancel a pending or confirmed spot", () => {
    expect(checkAction("cancel", game(), part(), P1, NOW)).toEqual({
      status: "cancelled",
      cancelledBy: "player",
    });
    expect(checkAction("cancel", game(), part({ status: "approved" }), P1, NOW)).toEqual({
      status: "cancelled",
      cancelledBy: "player",
    });
  });
  it("rejects the wrong actor", () => {
    expect(codeOf(() => checkAction("approve", game(), part(), P1, NOW))).toBe("FORBIDDEN");
    expect(codeOf(() => checkAction("cancel", game(), part(), ORG, NOW))).toBe("FORBIDDEN");
    expect(codeOf(() => checkAction("cancel", game(), part(), "stranger", NOW))).toBe("FORBIDDEN");
  });
  it("never touches the organizer's own spot", () => {
    const own = part({ playerId: ORG, status: "approved" });
    expect(codeOf(() => checkAction("remove", game(), own, ORG, NOW))).toBe("OWN_GAME");
    expect(codeOf(() => checkAction("cancel", game(), own, ORG, NOW))).toBe("OWN_GAME");
  });
  it("is read only once cancelled or started", () => {
    expect(
      codeOf(() => checkAction("approve", game({ status: "cancelled" }), part(), ORG, NOW)),
    ).toBe("GAME_CANCELLED");
    expect(codeOf(() => checkAction("cancel", game(), part(), P1, START))).toBe("GAME_STARTED");
  });
  it("rejects transitions from the wrong status", () => {
    expect(
      codeOf(() => checkAction("approve", game(), part({ status: "approved" }), ORG, NOW)),
    ).toBe("INVALID_TRANSITION");
    expect(
      codeOf(() => checkAction("decline", game(), part({ status: "declined" }), ORG, NOW)),
    ).toBe("INVALID_TRANSITION");
    expect(codeOf(() => checkAction("remove", game(), part(), ORG, NOW))).toBe(
      "INVALID_TRANSITION",
    );
    expect(codeOf(() => checkAction("cancel", game(), part({ status: "declined" }), P1, NOW))).toBe(
      "INVALID_TRANSITION",
    );
  });
  it("blocks an approval when the game is full", () => {
    expect(
      codeOf(() => checkAction("approve", game({ confirmedCount: 4 }), part(), ORG, NOW)),
    ).toBe("GAME_FULL");
  });
});

describe("checkEditGame", () => {
  it("lets only the organizer edit, before the start", () => {
    expect(codeOf(() => checkEditGame(game(), {}, ORG, NOW))).toBeNull();
    expect(codeOf(() => checkEditGame(game(), {}, P1, NOW))).toBe("FORBIDDEN");
    expect(codeOf(() => checkEditGame(game({ status: "cancelled" }), {}, ORG, NOW))).toBe(
      "GAME_CANCELLED",
    );
    expect(codeOf(() => checkEditGame(game(), {}, ORG, START))).toBe("GAME_STARTED");
  });
  it("never takes a confirmed player's spot", () => {
    const three = game({ confirmedCount: 3 });
    expect(codeOf(() => checkEditGame(three, { capacity: 3 }, ORG, NOW))).toBeNull();
    expect(codeOf(() => checkEditGame(three, { capacity: 2 }, ORG, NOW))).toBe("SPOTS_TAKEN");
  });
});

describe("checkCancelGame and checkSchedule", () => {
  it("lets only the organizer cancel, before the start", () => {
    expect(codeOf(() => checkCancelGame(game(), ORG, NOW))).toBeNull();
    expect(codeOf(() => checkCancelGame(game(), P1, NOW))).toBe("FORBIDDEN");
    expect(codeOf(() => checkCancelGame(game({ status: "cancelled" }), ORG, NOW))).toBe(
      "GAME_CANCELLED",
    );
    expect(codeOf(() => checkCancelGame(game(), ORG, START))).toBe("GAME_STARTED");
  });
  it("rejects a start in the past and an end at or before the start", () => {
    expect(codeOf(() => checkSchedule(START, null, NOW))).toBeNull();
    expect(codeOf(() => checkSchedule(new Date("2026-06-01T11:00:00.000Z"), null, NOW))).toBe(
      "START_IN_PAST",
    );
    expect(codeOf(() => checkSchedule(START, new Date("2026-06-02T15:00:00.000Z"), NOW))).toBe(
      "END_BEFORE_START",
    );
    expect(codeOf(() => checkSchedule(START, START, NOW))).toBe("END_BEFORE_START");
  });
});
