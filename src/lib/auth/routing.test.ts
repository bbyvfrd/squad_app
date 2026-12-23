import { describe, expect, it } from "vitest";
import { afterSignIn, homeFor } from "./routing";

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
    expect(afterSignIn(null, "/app/games/1")).toBe("/intent");
  });
});
