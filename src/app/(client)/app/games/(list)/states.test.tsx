// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import GamesError from "./error";
import Loading from "./loading";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("sport=padel"),
}));

describe.each([
  ["loading", <Loading key="loading" />],
  ["error", <GamesError key="error" retry={() => {}} />],
])("Games %s state", (_, state) => {
  it("keeps the sport chips, with the URL's sport active", () => {
    render(state);
    const chips = within(screen.getByRole("navigation", { name: "Filter by sport" }));
    expect(chips.getAllByRole("link")).toHaveLength(9);
    expect(chips.getByRole("link", { name: "Padel" })).toHaveAttribute("aria-current", "page");
  });
});
