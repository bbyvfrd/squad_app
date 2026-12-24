// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getProfile } from "@/lib/profile/reads";
import type { Profile } from "@/lib/profile/types";
import ProfilePage from "./page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/guards", () => ({
  requirePlayer: vi.fn(async () => ({ id: "viewer", email: "viewer@example.com" })),
}));
vi.mock("@/lib/profile/reads", () => ({ getProfile: vi.fn() }));
vi.mock("@/lib/venues/reads", () => ({
  listCities: vi.fn(async () => [
    { key: "baku", name: "Baku" },
    { key: "ganja", name: "Ganja" },
  ]),
}));
vi.mock("@/components/booking/account-settings", () => ({
  AccountSettings: () => <button type="button">Sign out</button>,
}));

const fresh: Profile = {
  name: "Leyla Aliyeva",
  email: "viewer@example.com",
  picture: "/avatars/any-1.svg",
  avatar: "any-1",
  hasPhoto: false,
  city: null,
  sports: [],
  levels: {
    football: null,
    basketball: null,
    tennis: null,
    volleyball: null,
    padel: null,
    running: null,
    gym: null,
    swimming: null,
  },
  stats: { played: 0, hosted: 0, mostPlayed: null },
};
async function show(over: Partial<Profile> = {}) {
  vi.mocked(getProfile).mockResolvedValue({ ...fresh, ...over });
  render(await ProfilePage());
}
// The value a term is described by.
const valueOf = (term: string) => screen.getByText(term).closest("div");
const levels = () =>
  within(screen.getByRole("list", { name: "Your levels" }))
    .getAllByRole("button")
    .map((b) => b.textContent);

beforeEach(() => vi.clearAllMocks());

describe("Profile", () => {
  it("shows the player's name, email and city", async () => {
    await show({ city: { key: "ganja", name: "Ganja" } });
    expect(screen.getByRole("heading", { level: 1, name: "Profile" })).toBeInTheDocument();
    expect(screen.getByText("Leyla Aliyeva")).toBeInTheDocument();
    expect(screen.getByText("viewer@example.com")).toBeInTheDocument();
    expect(screen.getByText("Ganja")).toBeInTheDocument();
    expect(getProfile).toHaveBeenCalledWith({ id: "viewer", email: "viewer@example.com" });
  });

  it("shows the counts, the most played sport and every level", async () => {
    await show({
      levels: { ...fresh.levels, padel: "advanced" },
      stats: { played: 12, hosted: 3, mostPlayed: "volleyball" },
    });
    expect(valueOf("Played")).toHaveTextContent("12");
    expect(valueOf("Hosted")).toHaveTextContent("3");
    expect(valueOf("Most played")).toHaveTextContent("Volleyball");
    expect(levels()).toHaveLength(8);
    expect(levels()).toContainEqual(expect.stringMatching(/Padel.*Advanced/));
    expect(levels()).toContainEqual(expect.stringMatching(/Tennis.*Not set/));
  });

  it("looks normal for a new player", async () => {
    await show();
    expect(valueOf("Played")).toHaveTextContent("0");
    expect(valueOf("Hosted")).toHaveTextContent("0");
    expect(screen.queryByText("Most played")).toBeNull();
    expect(screen.getByText("City not set")).toBeInTheDocument();
    expect(levels().every((l) => l?.includes("Not set"))).toBe(true);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("leaves a failed read to the error screen", async () => {
    vi.mocked(getProfile).mockRejectedValueOnce(new Error("database is down"));
    await expect(ProfilePage()).rejects.toThrow("database is down");
  });

  it("links to past games on Playing, and has sign out", async () => {
    await show();
    expect(screen.getByRole("link", { name: "Past games" })).toHaveAttribute(
      "href",
      "/app/my-games?role=playing&when=past",
    );
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});

describe("Profile, sports", () => {
  it("lists the picked sports, or says there are none", async () => {
    await show({ sports: ["padel", "gym"] });
    expect(screen.getByRole("button", { name: /^Your sports/ })).toHaveTextContent(
      "Padel, Gym / Fitness",
    );
  });
  it("says when none are picked", async () => {
    await show();
    expect(screen.getByRole("button", { name: /^Your sports/ })).toHaveTextContent("Not set");
  });
});
