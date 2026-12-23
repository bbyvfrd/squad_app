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
  it("rejects non-canonical cursor timestamps", () => {
    // Postgres rejects these even though Date.parse accepts them
    expect(
      decodeCursor(
        Buffer.from("0000-01-01T00:00:00.000Z|0198f1b2-7c3a-7d4e-8f00-123456789abc").toString(
          "base64url",
        ),
      ),
    ).toBeNull();
    expect(
      decodeCursor(
        Buffer.from("+010000-01-01T00:00:00.000Z|0198f1b2-7c3a-7d4e-8f00-123456789abc").toString(
          "base64url",
        ),
      ),
    ).toBeNull();
    expect(
      decodeCursor(
        Buffer.from("-000001-01-01T00:00:00.000Z|0198f1b2-7c3a-7d4e-8f00-123456789abc").toString(
          "base64url",
        ),
      ),
    ).toBeNull();
    expect(
      decodeCursor(
        Buffer.from("2026-06-02 15:30|0198f1b2-7c3a-7d4e-8f00-123456789abc").toString("base64url"),
      ),
    ).toBeNull();
  });
  it("rejects impossible cursor dates", () => {
    // Dates that pass regex but are impossible (month 13, hour 25)
    expect(
      decodeCursor(
        Buffer.from("2026-13-01T00:00:00.000Z|0198f1b2-7c3a-7d4e-8f00-123456789abc").toString(
          "base64url",
        ),
      ),
    ).toBeNull();
    expect(
      decodeCursor(
        Buffer.from("2026-06-02T25:00:00.000Z|0198f1b2-7c3a-7d4e-8f00-123456789abc").toString(
          "base64url",
        ),
      ),
    ).toBeNull();
  });
});
