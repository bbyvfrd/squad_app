import { describe, expect, it } from "vitest";
import {
  bakuDays,
  bakuLocalToIso,
  bakuToday,
  formatAsked,
  formatDate,
  formatDayHeading,
  formatDayLong,
  formatDayShort,
  formatTime,
  formatTimeRange,
  formatWhen,
  sameDayNextWeek,
} from "./time";

const START = "2026-06-02T15:30:00.000Z"; // 19:30 in Baku
const END = "2026-06-02T17:00:00.000Z"; // 21:00 in Baku
const NOW = "2026-05-01T08:00:00.000Z";

describe("Baku time", () => {
  it("joins a Baku date and time into a UTC instant", () => {
    expect(bakuLocalToIso("2026-06-02", "19:30")).toBe(START);
  });
  it("rejects malformed input", () => {
    expect(() => bakuLocalToIso("02/06/2026", "19:30")).toThrow(RangeError);
    expect(() => bakuLocalToIso("2026-06-02", "7pm")).toThrow(RangeError);
  });
  it.each([
    ["2026-02-30", "19:30"],
    ["2027-02-29", "19:30"],
    ["2026-04-31", "19:30"],
    ["2026-13-01", "19:30"],
    ["2026-06-02", "24:00"],
    ["2026-06-02", "12:60"],
  ])("rejects the impossible %s %s instead of rolling it over", (date, time) => {
    expect(() => bakuLocalToIso(date, time)).toThrow(RangeError);
  });
  it("accepts a leap day and midnight", () => {
    expect(bakuLocalToIso("2028-02-29", "00:00")).toBe("2028-02-28T20:00:00.000Z");
  });
  it("formats days and times in Baku", () => {
    expect(formatTime(START)).toBe("19:30");
    expect(formatDayLong(START, NOW)).toBe("Tuesday, 2 June");
    expect(formatTimeRange(START, END)).toBe("19:30 to 21:00");
    expect(formatTimeRange(START, null)).toBe("19:30");
    expect(formatWhen(START, END, NOW)).toBe("Tue 2 Jun · 19:30 to 21:00");
  });
  it("knows today's Baku date across the UTC midnight boundary", () => {
    expect(bakuToday(new Date("2026-06-01T21:00:00.000Z"))).toBe("2026-06-02");
  });
});

describe("the year on a date", () => {
  const NEXT = "2027-06-02T15:30:00.000Z";
  it("is shown only when it is not the current year in Baku", () => {
    expect(formatDayShort(START, NOW)).toBe("Tue 2 Jun");
    expect(formatDayShort(NEXT, NOW)).toBe("Wed 2 Jun 2027");
    expect(formatDayLong(NEXT, NOW)).toBe("Wednesday, 2 June 2027");
    expect(formatWhen(NEXT, null, NOW)).toBe("Wed 2 Jun 2027 · 19:30");
    expect(formatDayShort(START, "2027-01-05T08:00:00.000Z")).toBe("Tue 2 Jun 2026");
  });
  it("takes both years from the Baku calendar, not the UTC one", () => {
    const newYear = "2026-12-31T20:30:00.000Z"; // Fri 1 Jan 2027, 00:30 in Baku
    expect(formatDayShort(newYear, "2026-12-31T19:00:00.000Z")).toBe("Fri 1 Jan 2027");
    expect(formatDayShort(newYear, "2026-12-31T20:00:00.000Z")).toBe("Fri 1 Jan");
  });
});

describe("formatAsked", () => {
  const now = "2026-06-03T08:00:00.000Z"; // Wed 3 Jun, 12:00 in Baku
  const ago = (ms: number) => new Date(Date.parse(now) - ms).toISOString();
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  it.each([
    [0, "Asked just now"],
    [MIN - 1, "Asked just now"],
    [-5 * MIN, "Asked just now"], // a clock running ahead of the server's
    [MIN, "Asked 1 min ago"],
    [5 * MIN, "Asked 5 min ago"],
    [HOUR - 1, "Asked 59 min ago"],
    [HOUR, "Asked 1 h ago"],
    [2 * HOUR, "Asked 2 h ago"],
    [23 * HOUR, "Asked 23 h ago"],
    [24 * HOUR - 1, "Asked 23 h ago"],
    [24 * HOUR, "Asked yesterday"], // Tue 2 Jun 12:00 in Baku
    [36 * HOUR, "Asked yesterday"], // Tue 2 Jun 00:00 in Baku
    [36 * HOUR + 1, "Asked Mon 1 Jun"],
    [72 * HOUR, "Asked Sun 31 May"],
  ])("%i ms ago reads %s", (ms, text) => {
    expect(formatAsked(ago(ms), now)).toBe(text);
  });
  it("takes yesterday from the Baku calendar, not the UTC one", () => {
    // now is Wed 3 Jun 00:30 in Baku, still Tue 2 Jun in UTC
    const late = "2026-06-02T20:30:00.000Z";
    // Mon 1 Jun 23:30 in Baku: two days back there, one in UTC
    expect(formatAsked("2026-06-01T19:30:00.000Z", late)).toBe("Asked Mon 1 Jun");
    // Tue 2 Jun 00:15 in Baku, though Mon 1 Jun in UTC
    expect(formatAsked("2026-06-01T20:15:00.000Z", late)).toBe("Asked yesterday");
  });
});

describe("formatDate", () => {
  it("always has the year, and goes by the Baku day", () => {
    expect(formatDate("2026-05-28T09:00:00.000Z")).toBe("28 May 2026");
    expect(formatDate("2026-05-27T20:30:00.000Z")).toBe("28 May 2026");
  });
});

describe("bakuDays", () => {
  it("holds 14 days from today in Baku, across a month and a year", () => {
    // 23:30 on 23 December in Baku, then half an hour later
    expect(bakuDays(new Date("2026-12-23T19:30:00Z"))[0]).toBe("2026-12-23");
    expect(bakuDays(new Date("2026-12-23T20:00:00Z"))).toEqual([
      ...["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29"],
      ...["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"],
      ...["2027-01-05", "2027-01-06"],
    ]);
  });
});

describe("formatDayHeading", () => {
  const now = "2026-12-23T20:30:00.000Z"; // 00:30 on the 24th in Baku
  it.each([
    ["2026-12-24", "Today"],
    ["2026-12-25", "Tomorrow"],
    ["2026-12-26", "Saturday, 26 December"],
    ["2027-01-02", "Saturday, 2 January 2027"],
  ])("calls %s %s", (day, name) => {
    expect(formatDayHeading(day, now)).toBe(name);
  });
});

describe("sameDayNextWeek", () => {
  const tuesday = "2026-06-02T15:30:00.000Z"; // 19:30 in Baku
  it.each([
    ["an hour later", "2026-06-02T16:30:00Z", "2026-06-09"],
    ["six days later", "2026-06-08T08:00:00Z", "2026-06-09"],
    ["a week later, not that same day", "2026-06-09T08:00:00Z", "2026-06-16"],
    ["months later", "2026-12-24T08:00:00Z", "2026-12-29"],
    ["before it starts", "2026-05-20T08:00:00Z", "2026-06-09"],
  ])("keeps the weekday %s", (_, now, date) => {
    expect(sameDayNextWeek(tuesday, new Date(now))).toBe(date);
  });
  it("goes by the date in Baku, not in UTC", () => {
    const night = "2026-06-02T20:30:00.000Z"; // 00:30 on Wednesday the 3rd
    expect(sameDayNextWeek(night, new Date("2026-06-09T20:30:00Z"))).toBe("2026-06-17");
  });
});
