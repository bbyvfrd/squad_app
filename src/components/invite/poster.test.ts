import { describe, expect, it } from "vitest";
import { drawable } from "./poster";

describe("drawable", () => {
  it("keeps Azerbaijani and Russian text", () => {
    expect(drawable("Çərşənbə axşamı, İğid Ğ")).toBe("Çərşənbə axşamı, İğid Ğ");
    expect(drawable("Футбол в Баку")).toBe("Футбол в Баку");
  });
  it("drops what the poster's fonts can't draw, and the gap it leaves", () => {
    expect(drawable("Sunday ⚽️ 5 a side 🔥")).toBe("Sunday 5 a side");
    expect(drawable("🏐🏐")).toBe("");
  });
  it("puts a letter typed with a combining mark together", () => {
    expect(drawable("s\u0327am")).toBe("şam");
  });
});
