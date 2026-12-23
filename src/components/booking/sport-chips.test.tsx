// src/components/booking/sport-chips.test.tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SportChips } from "./sport-chips";

const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

describe("SportChips", () => {
  it("filters Games by default", () => {
    render(<SportChips active="tennis" />);
    expect(href("All")).toBe("/app/games");
    expect(href("Football")).toBe("/app/games?sport=football");
    expect(screen.getByRole("link", { name: "Tennis" })).toHaveAttribute("aria-current", "page");
  });
  it("filters another list and carries its other filters", () => {
    render(<SportChips basePath="/app/venues" keep={{ city: "baku", q: "a&b" }} active="padel" />);
    expect(href("Football")).toBe("/app/venues?city=baku&q=a%26b&sport=football");
    expect(href("All")).toBe("/app/venues?city=baku&q=a%26b");
  });
  it("leaves out a filter that is not set", () => {
    render(<SportChips basePath="/app/venues" keep={{ city: undefined, q: "sahil" }} />);
    expect(href("All")).toBe("/app/venues?q=sahil");
  });
});
