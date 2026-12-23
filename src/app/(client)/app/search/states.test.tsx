// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SearchError from "./error";
import SearchLayout from "./layout";
import Loading from "./loading";

let query = "";
const router = { replace: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/app/search",
  useSearchParams: () => new URLSearchParams(query),
}));
const box = () => screen.getByRole("textbox", { name: "Search games, venues and sports" });
const at = (q: string, state: React.ReactNode) => {
  query = q;
  return render(<SearchLayout>{state}</SearchLayout>);
};

beforeEach(() => {
  vi.useFakeTimers();
  router.replace.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("Search, around its results", () => {
  it("waits in the box before typing, and leads back to Home", () => {
    at("", <Loading />);
    expect(box()).toHaveFocus();
    expect(screen.getByRole("navigation", { name: "Browse by sport" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/app");
  });
  it("keeps the text while results load, without taking the focus", () => {
    at("q=sahil", <Loading />);
    expect(box()).toHaveValue("sahil");
    expect(box()).not.toHaveFocus();
    expect(screen.queryByRole("navigation", { name: "Browse by sport" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Venues" })).toBeInTheDocument();
  });
  it("starts both groups over for a new text", () => {
    at("q=sahil&games=15&venues=10", <Loading />);
    fireEvent.change(box(), { target: { value: "park" } });
    act(() => vi.advanceTimersByTime(300));
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/app/search?q=park", {
      scroll: false,
    });
  });
  it("tries again after an error once the text changes", () => {
    const retry = vi.fn();
    const { rerender } = at("q=sahil", <SearchError retry={retry} />);
    expect(screen.getByRole("heading", { name: "Results didn't load" })).toBeInTheDocument();
    query = "q=park";
    rerender(
      <SearchLayout>
        <SearchError retry={retry} />
      </SearchLayout>,
    );
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
