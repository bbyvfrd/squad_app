// src/app/(venue)/venue/(owner)/listings/pages.test.tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VenueError } from "@/lib/venues/errors";
import { getMyVenue, getVenueProfile, listCities } from "@/lib/venues/reads";
import ListingNotFound from "./[id]/edit/not-found";
import EditListingPage from "./[id]/edit/page";
import NewListingPage from "./new/page";

const NOT_FOUND = new Error("next: not found");
vi.mock("next/navigation", () => ({
  usePathname: () => "/venue/listings/v1/edit",
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  notFound: () => {
    throw NOT_FOUND;
  },
}));
vi.mock("@/lib/auth/guards", () => ({ requireOwner: vi.fn(async () => ({ id: "u1" })) }));
vi.mock("@/lib/venues/reads", () => ({
  getMyVenue: vi.fn(),
  getVenueProfile: vi.fn(),
  listCities: vi.fn(),
}));

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const edit = (id: string, view?: string) =>
  EditListingPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve({ view }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.mocked(listCities).mockResolvedValue([{ key: "baku", name: "Baku", center: null }]);
  vi.mocked(getVenueProfile).mockResolvedValue({
    businessName: "Sahil Sports",
    contactPhone: "+994005550101",
  });
  vi.mocked(getMyVenue).mockResolvedValue({
    id: ID,
    name: "Sahil Park",
    sports: ["football"],
    city: { key: "baku", name: "Baku" },
    address: "12 Shore Street, Sabail",
    phone: "+994005550102",
    price: null,
    photos: [],
    amenities: [],
    point: null,
    googlePlace: null,
    description: null,
    updatedAt: "2026-05-28T09:00:00.000Z",
  });
});

describe("NewListingPage", () => {
  it("starts with the phone from setup", async () => {
    render(await NewListingPage());
    expect(screen.getByRole("heading", { level: 1, name: "Add venue" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^phone/i)).toHaveValue("+994 00 555 01 01");
    expect(screen.getByLabelText(/^name/i)).toHaveValue("");
  });
});

describe("EditListingPage", () => {
  it("opens the owner's listing in the form", async () => {
    render(await edit(ID));
    expect(getMyVenue).toHaveBeenCalledWith("u1", ID);
    expect(screen.getByRole("heading", { level: 1, name: "Edit venue" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^name/i)).toHaveValue("Sahil Park");
    expect(screen.getByLabelText(/^phone/i)).toHaveValue("+994 00 555 01 02");
  });
  it("opens the preview from the dashboard", async () => {
    render(await edit(ID, "preview"));
    expect(screen.getByRole("heading", { level: 1, name: "Sahil Park" })).toBeInTheDocument();
  });
  it("is not found for a malformed id, without a read", async () => {
    await expect(edit("nope")).rejects.toBe(NOT_FOUND);
    expect(getMyVenue).not.toHaveBeenCalled();
  });
  it("is not found for a removed or someone else's listing", async () => {
    vi.mocked(getMyVenue).mockRejectedValue(new VenueError("NOT_FOUND"));
    await expect(edit(ID)).rejects.toBe(NOT_FOUND);
  });
  it("leaves any other failure to the error screen", async () => {
    vi.mocked(getMyVenue).mockRejectedValue(new Error("database down"));
    await expect(edit(ID)).rejects.toThrow("database down");
  });
  it("leads back to the dashboard from the not available screen", () => {
    render(<ListingNotFound />);
    expect(
      screen.getByRole("heading", { name: "This venue is not available" }),
    ).toBeInTheDocument();
    for (const link of screen.getAllByRole("link")) expect(link).toHaveAttribute("href", "/venue");
  });
});
