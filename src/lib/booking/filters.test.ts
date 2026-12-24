import { describe, expect, it } from "vitest";
import {
  gameCountsPath,
  gamesHref,
  readGameFilters,
  sheetFilters,
  sheetFiltersOn,
  type GameFilterValues,
} from "./filters";

const CITIES = [
  { key: "baku", name: "Baku" },
  { key: "ganja", name: "Ganja" },
];
const NOW = "2026-12-23T19:30:00.000Z"; // 23:30 on the 23rd in Baku
const read = (query: string) => readGameFilters(new URLSearchParams(query), CITIES, NOW);

describe("readGameFilters", () => {
  it("reads the sport, the city with its name, and the day", () => {
    expect(read("sport=padel&city=ganja&day=2026-12-26")).toEqual({
      sport: "padel",
      city: CITIES[1],
      day: "2026-12-26",
    });
  });
  it("takes the 14 days of the slider and no other", () => {
    expect(read("day=2026-12-23").day).toBe("2026-12-23");
    expect(read("day=2027-01-05").day).toBe("2027-01-05");
    expect(read("day=2026-12-22").day).toBeUndefined();
    expect(read("day=2027-01-06").day).toBeUndefined();
  });
  it("reads the filters of the sheet, in one order", () => {
    expect(read("time=night,morning,night&level=advanced,beginner&spots=1")).toEqual({
      time: ["morning", "night"],
      level: ["beginner", "advanced"],
      spots: true,
    });
  });
  it.each([
    ["nothing", ""],
    ["unknown values", "sport=cricket&city=atlantis&day=tomorrow&time=noon&level=expert&spots=yes"],
    ["a list with an unknown value", "time=morning,noon&level=beginner,expert"],
    [
      "repeated values",
      "sport=padel&sport=gym&city=baku&city=baku&day=2026-12-24&day=2026-12-25" +
        "&time=morning&time=night&level=amateur&level=amateur&spots=1&spots=1",
    ],
    ["empty values", "sport=&city=&day=&time=&level=&spots="],
  ])("counts %s as no filter", (_, query) => {
    expect(read(query)).toEqual({});
  });
});

describe("gamesHref", () => {
  it("is the plain list without filters", () => {
    expect(gamesHref({})).toBe("/app/games");
  });
  it("writes what readGameFilters reads back", () => {
    const filters: GameFilterValues = {
      sport: "gym",
      city: CITIES[0],
      day: "2026-12-25",
      time: ["morning", "night"],
      level: ["amateur"],
      spots: true,
    };
    const query = "sport=gym&city=baku&day=2026-12-25&time=morning%2Cnight&level=amateur&spots=1";
    expect(gamesHref({ ...filters, cursor: "abc" })).toBe(`/app/games?${query}&cursor=abc`);
    expect(gameCountsPath(filters)).toBe(`/api/v1/games/counts?${query}`);
    expect(read(query)).toEqual(filters);
  });
  it("keeps the map, which the counts know nothing of", () => {
    const filters = read("view=map&sport=gym");
    expect(gamesHref(filters)).toBe("/app/games?sport=gym&view=map");
    expect(gameCountsPath(filters)).toBe("/api/v1/games/counts?sport=gym");
    expect(read("view=globe").view).toBeUndefined();
  });
  it("leaves out a list with nothing in it", () => {
    expect(gamesHref({ time: [], level: [] })).toBe("/app/games");
  });
});

describe("the filters of the sheet", () => {
  it("leaves out the ones that are always on the screen", () => {
    expect(sheetFilters(read("sport=gym&city=baku&day=2026-12-25&time=night&spots=1"))).toEqual({
      time: ["night"],
      spots: true,
    });
  });
  it.each([
    ["", 0],
    ["sport=gym&city=baku&day=2026-12-25", 0],
    ["time=morning,evening,night", 1],
    ["time=morning&level=beginner,amateur", 2],
    ["sport=gym&time=morning&level=beginner&spots=1", 3],
  ])("counts the groups that are on in %j", (query, on) => {
    expect(sheetFiltersOn(read(query))).toBe(on);
  });
});
