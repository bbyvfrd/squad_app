// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import MyGamesError from "./error";
import Loading from "./loading";

let query = "role=playing&when=past";
vi.mock("next/navigation", () => ({
  usePathname: () => "/app/my-games",
  useSearchParams: () => new URLSearchParams(query),
}));

const current = (nav: string) =>
  within(screen.getByRole("navigation", { name: nav }))
    .getAllByRole("link")
    .filter((a) => a.getAttribute("aria-current") === "page")
    .map((a) => a.textContent);

describe.each([
  ["loading", <Loading key="loading" />],
  ["error", <MyGamesError key="error" retry={() => {}} />],
])("My games %s state", (_, state) => {
  it("keeps the top bar and both controls, with the URL's choice active", () => {
    render(state);
    expect(screen.getByRole("heading", { level: 1, name: "My games" })).toBeInTheDocument();
    expect(current("Hosting or playing")).toEqual(["Playing"]);
    expect(current("Upcoming or past")).toEqual(["Past"]);
  });
});

// Next resets an error boundary on a pathname change only, and the controls change just
// the query, so the error state has to recover by itself.
describe("My games error state, after a control is followed", () => {
  it("retries once the query changes, and not before", () => {
    const retry = vi.fn();
    const { rerender } = render(<MyGamesError retry={retry} />);
    rerender(<MyGamesError retry={retry} />);
    expect(retry).not.toHaveBeenCalled();
    query = "role=hosting";
    rerender(<MyGamesError retry={retry} />);
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe("My games loading state", () => {
  it.each([
    ["role=hosting&when=past", 3],
    ["role=hosting", 0],
    ["role=playing&when=past", 0],
  ])("has room for Play again only where it will be: %s", (search, buttons) => {
    query = search;
    const { container } = render(<Loading />);
    expect(container.querySelectorAll(".v1-replay-action")).toHaveLength(buttons);
    expect(container.querySelectorAll(".v1-card")).toHaveLength(3);
  });
});
