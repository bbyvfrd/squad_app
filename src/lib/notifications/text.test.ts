import { describe as group, expect, it } from "vitest";
import { describe } from "./text";
import { NOTIFICATION_KINDS, type NotificationKind } from "./types";

const NOW = "2026-12-24T12:00:00.000Z";
const facts = {
  gameId: "g1",
  gameTitle: "Friday five",
  startsAt: "2026-12-26T15:30:00.000Z", // 19:30 in Baku
  endsAt: "2026-12-26T17:00:00.000Z",
  place: "Test Arena",
  actor: "Nigar",
};
const say = (kind: NotificationKind, over: Partial<typeof facts> | { actor: null } = {}) =>
  describe({ ...facts, kind, ...over }, NOW);

group("the words of a notification", () => {
  it("say who, which game and when in Baku", () => {
    expect(say("spot_requested")).toEqual({
      title: "Nigar asked for a spot",
      body: "Friday five · Sat 26 Dec · 19:30",
      href: "/app/games/g1/requests",
    });
    expect(say("player_left").title).toBe("Nigar left your game");
  });

  it("give the whole time and the place where that is the news", () => {
    expect(say("game_changed").body).toBe("Now Sat 26 Dec · 19:30 to 21:00 · Test Arena");
    expect(say("reminder_day")).toMatchObject({
      title: "Coming up: Friday five",
      body: "Sat 26 Dec · 19:30 to 21:00 · Test Arena",
    });
    expect(say("reminder_soon").title).toBe("Friday five starts at 19:30");
  });

  it("do without a person who is gone, and without a place", () => {
    expect(say("spot_requested", { actor: null }).title).toBe("A player asked for a spot");
    expect(say("chat_message", { actor: null }).body).toBe("Friday five · Sat 26 Dec · 19:30");
    const nowhere = describe({ ...facts, kind: "reminder_day", place: null }, NOW);
    expect(nowhere.body).toBe("Sat 26 Dec · 19:30 to 21:00");
  });

  // docs/design/design-system.md: no exclamation marks, no em dashes, and never "Waitlist"
  it.each(NOTIFICATION_KINDS)("follow the copy rules and lead into the app: %s", (kind) => {
    const { title, body, href } = say(kind);
    expect(`${title} ${body}`).not.toMatch(/[!—]|waitlist/i);
    expect(href).toMatch(/^\/app\/games\/g1(\/requests|\/chat)?$/);
  });
});
