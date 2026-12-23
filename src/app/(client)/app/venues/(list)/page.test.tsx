// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePlayer } from "@/lib/auth/guards";
import { VenueError } from "@/lib/venues/errors";
import { listVenues } from "@/lib/venues/reads";
import type { VenueSummary } from "@/lib/venues/types";
import VenuesPage from "./page";

vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "viewer" })) }));
vi.mock("@/lib/venues/reads", () => ({
  listVenues: vi.fn(),
  listCities: vi.fn(async () => [{ key: "baku", name: "Baku" }]),
}));

const list = vi.mocked(listVenues);
const NO_FILTER = { sport: undefined, city: undefined, q: undefined };

const venue = (n: number): VenueSummary => ({
  id: `v${n}`,
  name: `Venue ${n}`,
  sports: ["padel"],
  city: { key: "baku", name: "Baku" },
  address: "12 Shore Street",
  price: null,
});
const venues = (n: number) => Array.from({ length: n }, (_, i) => venue(i + 1));

async function show(params: Record<string, string | string[]> = {}) {
  render(await VenuesPage({ searchParams: Promise.resolve(params) }));
}
const heading = () => screen.getByRole("heading", { level: 2 }).textContent;

beforeEach(() => {
  list.mockReset();
  list.mockResolvedValue({ items: venues(10), nextCursor: null });
});

describe("VenuesPage", () => {
  it("counts a complete list and says its order", async () => {
    await show();
    expect(requirePlayer).toHaveBeenCalled();
    expect(heading()).toBe("10 venues");
    expect(screen.getByText("A to Z")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Venue 3/ })).toHaveAttribute("href", "/app/venues/v3");
    expect(screen.queryByRole("link", { name: "Show more" })).toBeNull();
  });
  it("counts one venue in the singular", async () => {
    list.mockResolvedValue({ items: venues(1), nextCursor: null });
    await show();
    expect(heading()).toBe("1 venue");
  });
  it("gives no number when there is a next page, and keeps the filters on the way there", async () => {
    list.mockResolvedValue({ items: venues(2), nextCursor: "next" });
    await show({ sport: "padel", city: "baku", q: "a&b" });
    expect(list).toHaveBeenCalledExactlyOnceWith({ sport: "padel", city: "baku", q: "a&b" });
    expect(heading()).toBe("Venues");
    expect(screen.getByRole("link", { name: "Show more" })).toHaveAttribute(
      "href",
      "/app/venues?sport=padel&city=baku&q=a%26b&cursor=next",
    );
  });
  it("gives no number on a later page, even the last one", async () => {
    await show({ cursor: "abc" });
    expect(heading()).toBe("Venues");
    expect(list).toHaveBeenCalledExactlyOnceWith({ ...NO_FILTER, cursor: "abc" });
  });
  it("counts an unknown or repeated filter as all", async () => {
    await show({ sport: "cricket", city: "atlantis", q: ["a", "b"] });
    expect(list).toHaveBeenCalledExactlyOnceWith(NO_FILTER);
  });
  it("shows the first page, with its count, for a stale cursor", async () => {
    list.mockRejectedValueOnce(new VenueError("INVALID_INPUT"));
    await show({ cursor: "garbage" });
    expect(list).toHaveBeenLastCalledWith(NO_FILTER);
    expect(heading()).toBe("10 venues");
  });
  it("shows the first page when nothing is left behind the cursor", async () => {
    list.mockResolvedValueOnce({ items: [], nextCursor: null });
    await show({ cursor: "past-the-end" });
    expect(heading()).toBe("10 venues");
  });
  it("lets any other failure reach the error screen", async () => {
    const down = new Error("database down");
    list.mockRejectedValue(down);
    await expect(show({ cursor: "abc" })).rejects.toBe(down);
  });
});

describe("VenuesPage without a venue to show", () => {
  beforeEach(() => {
    list.mockResolvedValue({ items: [], nextCursor: null });
  });
  it.each<Record<string, string>>([{ sport: "gym" }, { city: "baku" }, { q: "zzz" }])(
    "offers to clear the filters for %o",
    async (params) => {
      await show(params);
      expect(heading()).toBe("No venues match");
      expect(
        screen.getByText("Try another sport or city, or a shorter search."),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Clear filters" })).toHaveAttribute(
        "href",
        "/app/venues",
      );
    },
  );
  it("says there are none yet when nothing is filtered", async () => {
    await show();
    expect(heading()).toBe("No venues yet");
    expect(screen.getByText("Nothing is listed here so far.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
