// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePlayer } from "@/lib/auth/guards";
import { pageBehind } from "@/lib/ui/list-return";
import { VenueError } from "@/lib/venues/errors";
import { countVenues, listVenues, listVenuesOnMap } from "@/lib/venues/reads";
import type { VenueSummary } from "@/lib/venues/types";
import VenuesPage from "./page";

vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "viewer" })) }));
vi.mock("@/lib/venues/reads", () => ({
  listVenues: vi.fn(),
  listVenuesOnMap: vi.fn(),
  countVenues: vi.fn(),
  listCities: vi.fn(async () => [
    { key: "baku", name: "Baku", center: { lat: 40.4093, lng: 49.8671 } },
  ]),
}));
vi.mock("@/lib/booking/reads", () => ({
  getStartingCity: vi.fn(async () => ({ key: "baku", name: "Baku" })),
}));
const { VenuesMap } = vi.hoisted(() => ({ VenuesMap: vi.fn(() => "the map") })); // has its own tests
vi.mock("@/components/map/venues-map", () => ({ VenuesMap }));

const list = vi.mocked(listVenues);
const total = vi.mocked(countVenues);

const venue = (n: number): VenueSummary => ({
  id: `v${n}`,
  name: `Venue ${n}`,
  sports: ["padel"],
  city: { key: "baku", name: "Baku" },
  address: "12 Shore Street",
  price: null,
  photo: null,
  point: null,
});
const venues = (n: number) => Array.from({ length: n }, (_, i) => venue(i + 1));

async function show(params: Record<string, string | string[]> = {}) {
  render(await VenuesPage({ searchParams: Promise.resolve(params) }));
}
const heading = () => screen.getByRole("heading", { level: 2 }).textContent;

beforeEach(() => {
  list.mockReset();
  total.mockReset();
  list.mockResolvedValue({ items: venues(10), nextCursor: null });
  total.mockResolvedValue(10);
});

describe("VenuesPage", () => {
  it("counts the venues, says so to a screen reader, and says their order", async () => {
    await show();
    expect(requirePlayer).toHaveBeenCalled();
    expect(heading()).toBe("10 venues");
    expect(screen.getByRole("status")).toHaveTextContent("10 venues");
    expect(screen.getByText("A to Z")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Venue 3/ })).toHaveAttribute(
      "href",
      "/app/venues/v3",
    );
    expect(screen.queryByRole("link", { name: "Show more" })).toBeNull();
  });
  it("counts one venue in the singular", async () => {
    list.mockResolvedValue({ items: venues(1), nextCursor: null });
    total.mockResolvedValue(1);
    await show();
    expect(heading()).toBe("1 venue");
  });
  it("counts what the filters leave, and keeps them on the way to the next page", async () => {
    list.mockResolvedValue({ items: venues(20), nextCursor: "next" });
    total.mockResolvedValue(34);
    const query = { sport: "padel", city: "baku", q: "a&b", unit: "hour", maxPrice: "40" };
    await show({ ...query, games: "1", sort: "price" });
    const asked = { ...query, maxPrice: 40, games: true };
    expect(list).toHaveBeenCalledExactlyOnceWith({ ...asked, sort: "price" });
    expect(total).toHaveBeenCalledExactlyOnceWith(asked);
    expect(heading()).toBe("34 venues");
    expect(screen.getByText("Lowest price")).toBeInTheDocument();
    expect(screen.queryByText("A to Z")).toBeNull();
    expect(screen.getByRole("link", { name: "Show more" })).toHaveAttribute(
      "href",
      "/app/venues?sport=padel&city=baku&q=a%26b&unit=hour&maxPrice=40&games=1&sort=price&cursor=next",
    );
  });
  it("gives the whole number on a later page too", async () => {
    total.mockResolvedValue(30);
    await show({ cursor: "abc" });
    expect(heading()).toBe("30 venues");
    expect(list).toHaveBeenCalledExactlyOnceWith({ cursor: "abc" });
  });
  it("counts an unknown or repeated filter as all", async () => {
    await show({ sport: "cricket", city: "atlantis", q: ["a", "b"], unit: "day", maxPrice: "40" });
    expect(list).toHaveBeenCalledExactlyOnceWith({});
  });
  it("shows the first page, with its count, for a stale cursor", async () => {
    list.mockRejectedValueOnce(new VenueError("INVALID_INPUT"));
    await show({ cursor: "garbage" });
    expect(list).toHaveBeenLastCalledWith({});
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

it("remembers the list for the venue that is opened from it", async () => {
  history.replaceState(null, "", "/app/venues?unit=hour&sort=price");
  await show({ unit: "hour", sort: "price" });
  const link = screen.getByRole("link", { name: /^Venue 3/ });
  link.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(link);
  expect(pageBehind("/app/venues/v3")).toBe("/app/venues?unit=hour&sort=price");
});

describe("VenuesPage on the map", () => {
  const onMap = vi.mocked(listVenuesOnMap);
  const hrefOf = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
  beforeEach(() => {
    onMap.mockReset();
    onMap.mockResolvedValue(venues(3));
    VenuesMap.mockClear();
  });

  it("is one tap from the list, with the same filters", async () => {
    await show({ sport: "padel", sort: "price", cursor: "abc" });
    expect(hrefOf("Show map")).toBe("/app/venues?sport=padel&sort=price&view=map");
  });
  it("shows what the filters leave, from the player's city", async () => {
    await show({ view: "map", sport: "padel", q: "sah" });
    expect(list).not.toHaveBeenCalled();
    expect(onMap).toHaveBeenCalledExactlyOnceWith({ sport: "padel", q: "sah" });
    expect(VenuesMap).toHaveBeenCalledWith(
      {
        venues: venues(3),
        href: "/app/venues?sport=padel&q=sah&view=map",
        listHref: "/app/venues?sport=padel&q=sah",
        home: { lat: 40.4093, lng: 49.8671 },
      },
      undefined,
    );
    expect(heading()).toBe("10 venues");
    expect(screen.getByText("3 of 10 on the map")).toBeInTheDocument();
    expect(hrefOf("Show list")).toBe("/app/venues?sport=padel&q=sah");
  });
  it("says so when none of them has a spot", async () => {
    onMap.mockResolvedValue([]);
    await show({ view: "map" });
    expect(screen.getByRole("heading", { name: "Not on the map yet" })).toBeInTheDocument();
    expect(VenuesMap).not.toHaveBeenCalled();
  });
});

describe("VenuesPage without a venue to show", () => {
  beforeEach(() => {
    list.mockResolvedValue({ items: [], nextCursor: null });
    total.mockResolvedValue(0);
  });
  it.each<Record<string, string>>([
    { sport: "gym" },
    { city: "baku" },
    { q: "zzz" },
    { unit: "hour" },
    { games: "1", sort: "price" },
  ])("offers to clear the filters for %o", async (params) => {
    await show(params);
    expect(heading()).toBe("No venues match");
    expect(screen.getByText("Try a shorter search or fewer filters.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Clear filters" })).toHaveAttribute(
      "href",
      "/app/venues",
    );
  });
  it.each<Record<string, string>>([{}, { sort: "price" }])(
    "says there are none yet for %o",
    async (params) => {
      await show(params);
      expect(heading()).toBe("No venues yet");
      expect(screen.getByRole("link", { name: "Create game" })).toHaveAttribute(
        "href",
        "/app/games/new",
      );
    },
  );
});
