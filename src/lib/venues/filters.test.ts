import { describe, expect, it } from "vitest";
import { readVenueFilters } from "./filters";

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
  it.each([
    ["nothing", ""],
    ["unknown values", "sport=cricket&city=atlantis"],
    ["repeated values", "sport=padel&sport=gym&city=baku&city=ganja&q=a&q=b"],
    ["a blank search", "q=%20"],
    ["a search over 80 characters", `q=${"a".repeat(81)}`],
    ["a search Postgres would refuse", "q=%00"],
  ])("counts %s as no filter", (_, query) => {
    expect(read(query)).toEqual({ sport: undefined, city: undefined, q: undefined });
  });
});
