// src/components/venues/venue-card.test.tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { VenueSummary } from "@/lib/venues/types";
import { VenueCard } from "./venue-card";

const VENUE: VenueSummary = {
  id: "v1",
  name: "Union Sports Centre",
  sports: ["football", "basketball", "tennis", "volleyball"],
  city: { key: "baku", name: "Baku" },
  address: "90 Union Avenue, Xətai",
  price: { amount: 70, unit: "hour" },
};

describe("VenueCard", () => {
  it("links to the venue and shows its name, place, sports and price", () => {
    render(<VenueCard venue={VENUE} href="/app/venues/v1" />);
    const card = screen.getByRole("link");
    expect(card).toHaveAttribute("href", "/app/venues/v1");
    expect(card).toHaveTextContent("Union Sports Centre");
    expect(card).toHaveTextContent("90 Union Avenue, Xətai, Baku");
    expect(card).toHaveTextContent("Football, Basketball, Tennis +1");
    expect(card).toHaveTextContent("From 70 ₼ / hour");
  });
  it("counts no more sports when three are all of them", () => {
    render(<VenueCard venue={{ ...VENUE, sports: ["football", "tennis", "gym"] }} />);
    expect(screen.getByText("Football, Tennis, Gym / Fitness")).toBeInTheDocument();
  });
  it("has no price line without a price", () => {
    render(<VenueCard venue={{ ...VENUE, price: null }} />);
    expect(screen.queryByText(/From/)).toBeNull();
  });
  it("is a plain block without an address to go to", () => {
    render(<VenueCard venue={VENUE} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Union Sports Centre")).toBeInTheDocument();
  });
});
