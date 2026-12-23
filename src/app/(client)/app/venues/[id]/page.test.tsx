// src/app/(client)/app/venues/[id]/page.test.tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireUser } from "@/lib/auth/session";
import { VenueError } from "@/lib/venues/errors";
import { getVenue } from "@/lib/venues/reads";
import VenueNotFound from "./not-found";
import VenuePage from "./page";

const NOT_FOUND = new Error("next: not found");
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw NOT_FOUND;
  },
}));
vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn(async () => ({ id: "u1" })) }));
vi.mock("@/lib/venues/reads", () => ({ getVenue: vi.fn() }));

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const page = (id: string) => VenuePage({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.mocked(getVenue).mockReset();
});

describe("VenuePage", () => {
  it("shows the venue to a signed in player", async () => {
    vi.mocked(getVenue).mockResolvedValue({
      id: ID,
      name: "Sahil Park",
      sports: ["football"],
      city: { key: "baku", name: "Baku" },
      address: "12 Shore Street, Sabail",
      phone: "+994005550101",
      price: null,
      description: null,
      updatedAt: "2026-05-28T09:00:00.000Z",
    });
    render(await page(ID));
    expect(screen.getByRole("heading", { name: "Sahil Park" })).toBeInTheDocument();
    expect(requireUser).toHaveBeenCalled();
    expect(getVenue).toHaveBeenCalledWith(ID);
  });
  it("is not found for a malformed id, without touching the database", async () => {
    await expect(page("nope")).rejects.toBe(NOT_FOUND);
    expect(getVenue).not.toHaveBeenCalled();
  });
  it("is not found for an unknown or removed venue", async () => {
    vi.mocked(getVenue).mockRejectedValue(new VenueError("NOT_FOUND"));
    await expect(page(ID)).rejects.toBe(NOT_FOUND);
  });
  it("lets any other failure reach the error screen", async () => {
    const down = new Error("database down");
    vi.mocked(getVenue).mockRejectedValue(down);
    await expect(page(ID)).rejects.toBe(down);
  });
});

describe("VenueNotFound", () => {
  it("says so and leads back to the venues", () => {
    render(<VenueNotFound />);
    expect(screen.getByText("This venue is not available")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse venues" })).toHaveAttribute(
      "href",
      "/app/venues",
    );
  });
});
