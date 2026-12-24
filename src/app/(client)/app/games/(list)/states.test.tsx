// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import GamesError from "./error";
import Loading from "./loading";

let query = "sport=padel&city=baku&day=2026-12-26&time=night&level=amateur&spots=1";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(query),
}));

describe.each([
  ["loading", <Loading key="loading" />],
  ["error", <GamesError key="error" retry={() => {}} />],
])("Games %s state", (_, state) => {
  it("keeps the sport chips, with the URL's sport active and its other filters kept", () => {
    render(state);
    const chips = within(screen.getByRole("navigation", { name: "Filter by sport" }));
    expect(chips.getAllByRole("link")).toHaveLength(9);
    expect(chips.getByRole("link", { name: "Padel" })).toHaveAttribute("aria-current", "page");
    expect(chips.getByRole("link", { name: "Tennis" })).toHaveAttribute(
      "href",
      "/app/games?sport=tennis&city=baku&day=2026-12-26&time=night&level=amateur&spots=1",
    );
  });
});

it("has the shape of the map while the map view loads", () => {
  query = "view=map";
  const { container } = render(<Loading />);
  expect(container.querySelector(".mp-stage")).not.toBeNull();
  expect(container.querySelector(".v1-list")).toBeNull();
});

// Next resets an error boundary on a pathname change only, and a chip changes just
// the query, so the error state has to recover by itself.
describe("Games error state, after a chip is followed", () => {
  it("retries once the query changes, and not before", () => {
    const retry = vi.fn();
    const { rerender } = render(<GamesError retry={retry} />);
    rerender(<GamesError retry={retry} />);
    expect(retry).not.toHaveBeenCalled();
    query = "";
    rerender(<GamesError retry={retry} />);
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
