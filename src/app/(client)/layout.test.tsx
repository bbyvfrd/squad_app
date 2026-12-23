// src/app/(client)/layout.test.tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hasLiveVenues } from "@/lib/venues/reads";
import ClientLayout from "./layout";

vi.mock("next/navigation", () => ({ usePathname: () => "/app" }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("@/lib/venues/reads", () => ({ hasLiveVenues: vi.fn() }));

const show = async () => render(await ClientLayout({ children: "the screen" }));

beforeEach(() => {
  vi.mocked(hasLiveVenues).mockReset();
});

// each link's text is its icon's name, then its label
const tabs = () => screen.getAllByRole("link").map((a) => a.lastElementChild?.textContent);

describe("ClientLayout", () => {
  it("shows the Venues tab while a venue is live", async () => {
    vi.mocked(hasLiveVenues).mockResolvedValue(true);
    await show();
    expect(screen.getByRole("link", { name: "Venues" })).toBeInTheDocument();
  });
  it("leaves only that tab out without one", async () => {
    vi.mocked(hasLiveVenues).mockResolvedValue(false);
    await show();
    expect(tabs()).toEqual(["Home", "Games", "Profile"]);
  });
  it("opens the app without it when the check fails", async () => {
    vi.mocked(hasLiveVenues).mockRejectedValue(new Error("database down"));
    await show();
    expect(screen.getByText("the screen")).toBeInTheDocument();
    expect(tabs()).toEqual(["Home", "Games", "Profile"]);
  });
});
