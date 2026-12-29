// e2e/helpers/venues.ts
import type { Page } from "@playwright/test";
import { api } from "./booking";

// Unique, so a search finds this run's venue only.
export const venueName = () => `E2E Venue ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

// Makes the page's new account a venue account.
export const setUpVenue = (page: Page, businessName = "E2E Sports") =>
  api(page, "POST", "/api/v1/me/venue-profile", { businessName, contactPhone: "+994005550199" });

export async function listVenue(
  page: Page,
  over: {
    name?: string;
    address?: string;
    point?: { lat: number; lng: number };
    amenities?: string[];
    price?: { amount: number; unit: "hour" | "visit" } | null;
  } = {},
) {
  const listing = { name: venueName(), address: "12 Shore Street, Sabail", ...over };
  const { venue } = await api<{ venue: { id: string } }>(page, "POST", "/api/v1/venues", {
    sports: ["football", "basketball"],
    city: "baku",
    phone: "+994005550199",
    description: "Artificial grass, floodlights and changing rooms.",
    price: { amount: 80, unit: "hour" },
    ...listing,
  });
  return { ...listing, id: venue.id, url: `/app/venues/${venue.id}` };
}
