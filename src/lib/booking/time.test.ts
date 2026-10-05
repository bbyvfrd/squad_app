import { describe, expect, it } from "vitest";
import {
  bakuLocalToIso,
  bakuToday,
  formatDayLong,
  formatTime,
  formatTimeRange,
  formatWhen,
} from "./time";

const START = "2026-06-02T15:30:00.000Z"; // 19:30 in Baku
const END = "2026-06-02T17:00:00.000Z"; // 21:00 in Baku

describe("Baku time", () => {
  it("joins a Baku date and time into a UTC instant", () => {
    expect(bakuLocalToIso("2026-06-02", "19:30")).toBe(START);
  });
  it("rejects malformed input", () => {
    expect(() => bakuLocalToIso("02/06/2026", "19:30")).toThrow(RangeError);
    expect(() => bakuLocalToIso("2026-06-02", "7pm")).toThrow(RangeError);
  });
  it("formats days and times in Baku", () => {
    expect(formatTime(START)).toBe("19:30");
    expect(formatDayLong(START)).toBe("Tuesday, 2 June");
    expect(formatTimeRange(START, END)).toBe("19:30 to 21:00");
    expect(formatTimeRange(START, null)).toBe("19:30");
    expect(formatWhen(START, END)).toBe("Tue 2 Jun · 19:30 to 21:00");
  });
  it("knows today's Baku date across the UTC midnight boundary", () => {
    expect(bakuToday(new Date("2026-06-01T21:00:00.000Z"))).toBe("2026-06-02");
  });
});
