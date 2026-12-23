import { describe, expect, it } from "vitest";
import { gamesHref, readGameFilters } from "./filters";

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
  it.each([
    ["nothing", ""],
    ["unknown values", "sport=cricket&city=atlantis&day=tomorrow"],
    ["repeated values", "sport=padel&sport=gym&city=baku&city=baku&day=2026-12-24&day=2026-12-25"],
    ["empty values", "sport=&city=&day="],
  ])("counts %s as no filter", (_, query) => {
    expect(read(query)).toEqual({ sport: undefined, city: undefined, day: undefined });
  });
});

describe("gamesHref", () => {
  it("is the plain list without filters", () => {
    expect(gamesHref({})).toBe("/app/games");
  });
  it("writes what readGameFilters reads back", () => {
    const filters = { sport: "gym", city: CITIES[0], day: "2026-12-25" } as const;
    const href = gamesHref({ ...filters, cursor: "abc" });
    expect(href).toBe("/app/games?sport=gym&city=baku&day=2026-12-25&cursor=abc");
    expect(read(href.split("?")[1]!)).toEqual(filters);
  });
});
