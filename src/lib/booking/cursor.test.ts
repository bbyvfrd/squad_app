import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor } from "./cursor";

describe("cursor", () => {
  it("round trips", () => {
    const c = { startsAt: "2026-06-02T15:30:00.000Z", id: "0198f1b2-7c3a-7d4e-8f00-123456789abc" };
    expect(decodeCursor(encodeCursor(c))).toEqual(c);
  });
  it("returns null for garbage", () => {
    expect(decodeCursor("%%%")).toBeNull();
    expect(decodeCursor(Buffer.from("nope").toString("base64url"))).toBeNull();
    expect(
      decodeCursor(Buffer.from("2026-06-02T15:30:00.000Z|not-a-uuid").toString("base64url")),
    ).toBeNull();
  });
});
