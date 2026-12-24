// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePlayer } from "@/lib/auth/guards";
import { listCities } from "@/lib/venues/reads";
import VenuesError from "./error";
import VenuesLayout from "./layout";
import Loading from "./loading";

let query = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "viewer" })) }));
vi.mock("@/lib/venues/reads", () => ({ listCities: vi.fn() }));

beforeEach(() => {
  query = "sport=padel&city=baku&q=sah";
  vi.mocked(listCities).mockReset();
  vi.mocked(listCities).mockResolvedValue([{ key: "baku", name: "Baku", center: null }]);
});

// The layout holds the heading and the filters, so they stay in every state of the list.
describe.each([
  ["loading", <Loading key="loading" />],
  ["error", <VenuesError key="error" retry={() => {}} />],
])("Venues %s state", (_, state) => {
  it("keeps the heading and the filters, as the URL has them", async () => {
    await act(async () => render(<VenuesLayout>{state}</VenuesLayout>));
    expect(screen.getByRole("heading", { level: 1, name: "Venues" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search venues" })).toHaveValue("sah");
    expect(screen.getByRole("button", { name: "City: Baku" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Padel" })).toHaveAttribute("aria-current", "page");
  });
});

describe("VenuesLayout", () => {
  it("shows the search and the sports before the cities are read", () => {
    vi.mocked(listCities).mockReturnValue(new Promise(() => {}));
    render(<VenuesLayout>the list</VenuesLayout>);
    expect(screen.getByRole("textbox", { name: "Search venues" })).toBeInTheDocument();
    expect(screen.getByText("the list")).toBeInTheDocument();
  });
  it("reads nothing for a visitor who is sent away", async () => {
    vi.mocked(requirePlayer).mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await act(async () => render(<VenuesLayout>the list</VenuesLayout>));
    expect(listCities).not.toHaveBeenCalled();
  });
  it("still shows the list's own state when the cities can't be read", async () => {
    vi.mocked(listCities).mockRejectedValue(new Error("database down"));
    const state = <VenuesError retry={() => {}} />;
    await act(async () => render(<VenuesLayout>{state}</VenuesLayout>));
    expect(screen.getByRole("heading", { name: "Venues didn't load" })).toBeInTheDocument();
  });
});

describe("Venues error state", () => {
  it("tries again on the button, and by itself once the filters change", () => {
    const retry = vi.fn();
    const { rerender } = render(<VenuesError retry={retry} />);
    screen.getByRole("button", { name: /Try again/ }).click();
    expect(retry).toHaveBeenCalledTimes(1);
    query = "";
    rerender(<VenuesError retry={retry} />);
    expect(retry).toHaveBeenCalledTimes(2);
  });
});
