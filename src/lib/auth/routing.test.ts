import { describe, expect, it } from "vitest";
import { afterIntent, afterSignIn, homeFor, withNext } from "./routing";

describe("homeFor", () => {
  it("gives each account type its own side", () => {
    expect(homeFor("player")).toBe("/app");
    expect(homeFor("venue")).toBe("/venue");
    expect(homeFor(null)).toBe("/intent");
  });
});

describe("afterSignIn", () => {
  it("follows next on the visitor's own side", () => {
    expect(afterSignIn("player", "/app")).toBe("/app");
    expect(afterSignIn("player", "/app/games/1?x=2")).toBe("/app/games/1?x=2");
    expect(afterSignIn("venue", "/venue/listings/new")).toBe("/venue/listings/new");
  });

  it.each([
    null,
    "",
    "/venue",
    "/application",
    "/app/../venue",
    "//evil.example",
    "//evil.example/app",
    "/\\evil.example/app",
    "https://evil.example/app",
    "http://",
    "javascript:alert(1)",
  ])("sends a player with next=%s home", (next) => {
    expect(afterSignIn("player", next)).toBe("/app");
  });

  it("never sends a venue to the player side", () => {
    expect(afterSignIn("venue", "/app/games/1")).toBe("/venue");
  });

  it("asks an undecided account to choose first", () => {
    expect(afterSignIn(null, "/venue/setup")).toBe("/intent");
    expect(afterSignIn(null, null)).toBe("/intent");
  });

  it("keeps the player's page for after that choice", () => {
    expect(afterSignIn(null, "/app/games/1")).toBe("/intent?next=%2Fapp%2Fgames%2F1");
  });
});

describe("afterIntent and withNext", () => {
  it("carry a player's page through sign-up", () => {
    expect(withNext("/signup", "/app/games/1?x=2")).toBe("/signup?next=%2Fapp%2Fgames%2F1%3Fx%3D2");
    expect(withNext("/forgot", "/app/games/1")).toBe("/forgot?next=%2Fapp%2Fgames%2F1");
    expect(afterIntent("/app/games/1?x=2")).toBe("/app/games/1?x=2");
  });

  it.each([null, "", "/venue", "//evil.example/app", "https://evil.example/app"])(
    "drop next=%s",
    (next) => {
      expect(withNext("/signin", next)).toBe("/signin");
      expect(afterIntent(next)).toBe("/app");
    },
  );
});
