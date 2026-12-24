// src/lib/profile/avatars.test.ts
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AVATAR_KEYS, AVATAR_LABELS, AVATAR_SETS, avatarOf, avatarUrl, pictureOf } from "./avatars";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const PHOTO = "0198f1b2-7c3a-7d4e-8f00-00000000000a";

describe("the drawings", () => {
  it("are exactly the avatars one can pick, with a label of their own", () => {
    const files = readdirSync("public/avatars").sort();
    expect(files).toEqual(AVATAR_KEYS.map((key) => `${key}.svg`).sort());
    expect(new Set(Object.values(AVATAR_LABELS)).size).toBe(AVATAR_KEYS.length);
  });
  it.each(AVATAR_KEYS)("%s is a small square SVG that loads nothing and runs nothing", (key) => {
    const svg = readFileSync(`public${avatarUrl(key)}`, "utf8");
    expect(svg.length).toBeLessThan(10_000);
    const [, box] = svg.match(/viewBox="([^"]+)"/)!;
    const [, , width, height] = box!.split(" ").map(Number);
    expect(width).toBe(height);
    expect(svg).not.toMatch(/<script|<image|<foreignObject|href="(?!#)|\son\w+=/i);
  });
});

describe("avatarOf", () => {
  it("is the chosen one", () => {
    expect(avatarOf(ID, "man-7")).toBe("man-7");
  });
  it("is always the same one for someone who never chose, and guesses no gender", () => {
    const picks = Array.from({ length: 64 }, (_, i) =>
      avatarOf(`${ID.slice(0, -2)}${i.toString(16).padStart(2, "0")}`, null),
    );
    expect(avatarOf(ID, null)).toBe(avatarOf(ID, null));
    expect(new Set(picks)).toEqual(new Set(AVATAR_SETS.anyone)); // each is used
  });
  it("falls back to one we have for an avatar we no longer draw", () => {
    expect(AVATAR_SETS.anyone).toContain(avatarOf(ID, "man-99"));
  });
});

describe("pictureOf", () => {
  it("is the photo when there is one, at an address of its own", () => {
    const row = { avatar: "man-1", photoId: PHOTO };
    expect(pictureOf(ID, row)).toBe(`/api/v1/players/${ID}/photo?v=${PHOTO}&size=small`);
    expect(pictureOf(ID, row, "large")).toContain("size=large");
  });
  it("is the avatar otherwise", () => {
    expect(pictureOf(ID, { avatar: "woman-2", photoId: null })).toBe("/avatars/woman-2.svg");
  });
});
