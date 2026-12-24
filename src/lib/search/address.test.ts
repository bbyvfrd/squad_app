import { describe, expect, it } from "vitest";
import { readSearch, searchHref } from "./address";

const read = (query: string) => readSearch(new URLSearchParams(query));

describe("readSearch", () => {
  it("reads the text and how many results each group shows", () => {
    expect(read("q=%20G%C9%99nclik%20&games=15&venues=10")).toEqual({
      q: "Gənclik",
      games: 15,
      venues: 10,
    });
  });
  it.each([
    ["nothing", ""],
    ["a blank text and empty numbers", "q=%20&games=&venues="],
    ["repeated values", "q=a&q=b&games=10&games=15&venues=10&venues=10"],
    ["a text that is too long", `q=${"a".repeat(81)}`],
    ["numbers no Show more leads to", "games=7&venues=-5"],
    ["numbers out of range", "games=1000&venues=0"],
    ["what is no number", "games=1e1&venues=ten"],
  ])("takes %s as a new search", (_, query) => {
    expect(read(query)).toEqual({ q: undefined, games: 5, venues: 5 });
  });
  it("stops at 50", () => {
    expect(read("q=a&games=50").games).toBe(50);
    expect(read("q=a&games=55").games).toBe(5);
  });
});

describe("searchHref", () => {
  it("leaves out what is as it starts", () => {
    expect(searchHref({ games: 5, venues: 5 })).toBe("/app/search");
    expect(searchHref({ q: "a&b", games: 5, venues: 5 })).toBe("/app/search?q=a%26b");
  });
  it("writes what readSearch reads back", () => {
    const search = { q: "Gənclik", games: 10, venues: 25 };
    expect(read(searchHref(search).split("?")[1]!)).toEqual(search);
  });
});
