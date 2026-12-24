// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getGameDetail } from "@/lib/booking/reads";
import type { GameDetail } from "@/lib/booking/types";
import { hasLiveVenues, listCities } from "@/lib/venues/reads";
import EditGamePage from "./page";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
  usePathname: () => "/",
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "u1" })) }));
vi.mock("@/lib/booking/reads", () => ({ getGameDetail: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({
  getVenue: vi.fn(),
  hasLiveVenues: vi.fn(),
  listCities: vi.fn(),
}));

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const hosted = {
  id: ID,
  sport: "padel",
  title: "Doubles",
  startsAt: "2099-06-02T15:30:00.000Z",
  endsAt: "2099-06-02T17:00:00.000Z",
  locationText: "School yard",
  venue: null,
  point: null,
  city: { key: "ganja", name: "Ganja" },
  skillLevel: null,
  notes: "Bring balls",
  capacity: 4,
  confirmedCount: 2,
  pendingCount: 0,
  status: "open",
  started: false,
  viewer: { role: "organizer" },
} as GameDetail;
const open = (over: Partial<GameDetail> = {}, id = ID) => {
  vi.mocked(getGameDetail).mockResolvedValue({ ...hosted, ...over });
  return EditGamePage({ params: Promise.resolve({ id }) });
};

beforeEach(() => {
  vi.mocked(hasLiveVenues).mockResolvedValue(false);
  vi.mocked(listCities).mockResolvedValue([{ key: "ganja", name: "Ganja", center: null }]);
});

describe("EditGamePage", () => {
  it("starts with the game as it is", async () => {
    render(await open());
    expect(screen.getByLabelText(/title/i)).toHaveValue("Doubles");
    expect(screen.getByLabelText(/^date/i)).toHaveValue("2099-06-02");
    expect(screen.getByLabelText(/start time/i)).toHaveValue("19:30");
    expect(screen.getByLabelText(/end time/i)).toHaveValue("21:00");
    expect(screen.getByLabelText(/location/i)).toHaveValue("School yard");
    expect(screen.getByRole("combobox", { name: /^City/ })).toHaveValue("ganja");
    expect(screen.getByLabelText(/notes/i)).toHaveValue("Bring balls");
  });
  it("is not found for a player", async () => {
    const viewer = { ...hosted.viewer, role: "player" as const };
    await expect(open({ viewer })).rejects.toThrow("NOT_FOUND");
    await expect(open({}, "nope")).rejects.toThrow("NOT_FOUND");
  });
  it.each([{ status: "cancelled" }, { started: true }] as const)(
    "leads back to a game that can't change: %j",
    async (over) => {
      await expect(open(over)).rejects.toThrow(`REDIRECT:/app/games/${ID}`);
    },
  );
});
