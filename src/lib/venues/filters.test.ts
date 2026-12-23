import { describe, expect, it } from "vitest";
import {
  readVenueFilters,
  sheetFilters,
  sheetFiltersOn,
  venueCountPath,
  venuesHref,
  type VenueFilterValues,
} from "./filters";

const CITIES = [
  { key: "baku", name: "Baku" },
  { key: "ganja", name: "Ganja" },
];
const read = (query: string) => readVenueFilters(new URLSearchParams(query), CITIES);

describe("readVenueFilters", () => {
  it("reads the sport, the city with its name, and the search", () => {
    expect(read("sport=padel&city=ganja&q=sahil")).toEqual({
      sport: "padel",
      city: CITIES[1],
      q: "sahil",
    });
  });
  it("reads the filters of the sheet, and the order", () => {
    expect(read("unit=visit&maxPrice=40&games=1&sort=price")).toEqual({
      unit: "visit",
      maxPrice: 40,
      games: true,
      sort: "price",
    });
  });
  it.each(["unit=hour", "unit=hour&maxPrice=150", "unit=hour&maxPrice=42", "unit=hour&maxPrice=x"])(
    "takes %s as any price per hour",
    (query) => {
      expect(read(query)).toEqual({ unit: "hour" });
    },
  );
  it("takes both ends of the slider that are a price", () => {
    expect(read("unit=hour&maxPrice=5").maxPrice).toBe(5);
    expect(read("unit=hour&maxPrice=145").maxPrice).toBe(145);
  });
  it.each([
    ["nothing", ""],
    ["unknown values", "sport=cricket&city=atlantis&unit=day&games=yes&sort=cheapest"],
    ["a price without its unit", "maxPrice=40"],
    ["a price with an unknown unit", "unit=day&maxPrice=40"],
    [
      "repeated values",
      "sport=padel&sport=gym&city=baku&city=ganja&q=a&q=b" +
        "&unit=hour&unit=visit&maxPrice=40&games=1&games=1&sort=price&sort=price",
    ],
    ["empty values", "sport=&city=&q=&unit=&maxPrice=&games=&sort="],
    ["the order the list has anyway", "sort=name"],
    ["a blank search", "q=%20"],
    ["a search over 80 characters", `q=${"a".repeat(81)}`],
    ["a search Postgres would refuse", "q=%00"],
  ])("counts %s as no filter", (_, query) => {
    expect(read(query)).toEqual({});
  });
});

describe("venuesHref", () => {
  it("is the plain list without filters", () => {
    expect(venuesHref({})).toBe("/app/venues");
  });
  it("writes what readVenueFilters reads back, and counts without the order", () => {
    const filters: VenueFilterValues = {
      sport: "gym",
      city: CITIES[0],
      q: "a&b",
      unit: "hour",
      maxPrice: 40,
      games: true,
      sort: "price",
    };
    const query = "sport=gym&city=baku&q=a%26b&unit=hour&maxPrice=40&games=1";
    expect(venuesHref({ ...filters, cursor: "abc" })).toBe(
      `/app/venues?${query}&sort=price&cursor=abc`,
    );
    expect(venueCountPath(filters)).toBe(`/api/v1/venues/count?${query}`);
    expect(read(`${query}&sort=price`)).toEqual(filters);
  });
});

describe("the filters of the sheet", () => {
  it("leaves out the ones that are always on the screen", () => {
    expect(
      sheetFilters(read("sport=gym&city=baku&q=a&unit=hour&maxPrice=40&games=1&sort=price")),
    ).toEqual({ unit: "hour", maxPrice: 40, games: true, sort: "price" });
  });
  it.each([
    ["", 0],
    ["sport=gym&city=baku&q=a", 0],
    ["sort=price", 0], // hides nothing
    ["unit=hour", 1],
    ["unit=hour&maxPrice=40&sort=price", 1],
    ["sport=gym&unit=visit&maxPrice=40&games=1", 2],
  ])("counts the groups that are on in %j", (query, on) => {
    expect(sheetFiltersOn(read(query))).toBe(on);
  });
});
