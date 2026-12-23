// src/app/(venue)/venue/(owner)/(home)/page.test.tsx
// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { getVenueProfile, listMyVenues } from "@/lib/venues/reads";
import type { VenueSummary } from "@/lib/venues/types";
import VenuesError from "./error";
import Loading from "./loading";
import OwnerHome from "./page";

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light" }) }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: vi.fn(async () => ({ id: "u1", email: "sahil@example.com" })),
}));
vi.mock("@/lib/venues/reads", () => ({ getVenueProfile: vi.fn(), listMyVenues: vi.fn() }));

const venue = (id: string, name: string): VenueSummary => ({
  id,
  name,
  sports: ["football"],
  city: { key: "baku", name: "Baku" },
  address: "12 Shore Street, Sabail",
  price: null,
});
const show = async (count: number) => {
  vi.mocked(listMyVenues).mockResolvedValue(
    Array.from({ length: count }, (_, i) => venue(`v${i}`, `Venue ${i}`)),
  );
  render(await OwnerHome());
};

// jsdom has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
});
beforeEach(() => {
  vi.mocked(getVenueProfile).mockResolvedValue({
    businessName: "Sahil Sports",
    contactPhone: "+994005550101",
  });
});

describe("OwnerHome", () => {
  // It renders alongside the layout that guards it, so its own read is refused too. That
  // is not an error worth a log line.
  it("leads an account that is not a venue away, and lets a real failure through", async () => {
    vi.mocked(listMyVenues).mockRejectedValueOnce(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    await expect(OwnerHome()).rejects.toThrow("redirect /venue/setup");
    vi.mocked(listMyVenues).mockRejectedValueOnce(new Error("database is down"));
    await expect(OwnerHome()).rejects.toThrow("database is down");
  });

  it("lists the owner's venues with room to add more", async () => {
    await show(2);
    expect(listMyVenues).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("heading", { level: 1, name: "Your venues" })).toBeInTheDocument();
    expect(screen.getByText("Sahil Sports")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "2 of 10 venues" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add venue" })).toHaveAttribute(
      "href",
      "/venue/listings/new",
    );
  });

  it("names the venue in each card's links", async () => {
    await show(2);
    expect(screen.getByRole("link", { name: "Preview Venue 1" })).toHaveAttribute(
      "href",
      "/venue/listings/v1/edit?view=preview",
    );
    expect(screen.getByRole("link", { name: "Edit Venue 1" })).toHaveAttribute(
      "href",
      "/venue/listings/v1/edit",
    );
  });

  it("invites a new owner to add the first one", async () => {
    await show(0);
    expect(screen.getByRole("heading", { name: "No venues yet" })).toBeInTheDocument();
    expect(screen.getByText("Add one so players can find it.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Add venue" })).toHaveLength(1);
    expect(screen.queryByText(/of 10 venues/)).toBeNull();
  });

  it("replaces Add venue with the limit at ten", async () => {
    await show(10);
    expect(screen.getByText("You have 10 venues, the most you can list")).toBeInTheDocument();
    expect(screen.getByText("Remove one to add another.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "10 of 10 venues" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Add venue" })).toBeNull();
  });

  it("opens the account sheet with the business and the email", async () => {
    await show(0);
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    const sheet = within(screen.getByRole("dialog", { name: "Account" }));
    expect(sheet.getByText("Sahil Sports · sahil@example.com")).toBeInTheDocument();
    expect(sheet.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});

describe("the other states", () => {
  it("keep the heading while loading", () => {
    render(<Loading />);
    expect(screen.getByRole("heading", { level: 1, name: "Your venues" })).toBeInTheDocument();
  });
  it("offer another try after an error", () => {
    const retry = vi.fn();
    render(<VenuesError retry={retry} />);
    expect(screen.getByRole("heading", { level: 1, name: "Your venues" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Venues didn't load" })).toBeInTheDocument();
    screen.getByRole("button", { name: "Try again" }).click();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
