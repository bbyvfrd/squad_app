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
  photo: null,
  point: null,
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
  it("starts a game there from a second link of its own", () => {
    render(<VenueCard venue={VENUE} href="/app/venues/v1" create />);
    const create = screen.getByRole("link", { name: "Create game at Union Sports Centre" });
    expect(create).toHaveTextContent("Create game here");
    expect(create).toHaveAttribute("href", "/app/games/new?venue=v1");
    const card = screen.getByRole("link", { name: /^Union Sports Centre/ });
    expect(card).not.toContainElement(create);
  });
  it("counts no more sports when three are all of them", () => {
    render(<VenueCard venue={{ ...VENUE, sports: ["football", "tennis", "gym"] }} />);
    expect(screen.getByText("Football, Tennis, Gym / Fitness")).toBeInTheDocument();
  });
  it("shows the photo when there is one, and lets the card name the venue", () => {
    const photo = { card: "/photo?size=card", page: "/photo?size=page" };
    const { container } = render(<VenueCard venue={{ ...VENUE, photo }} href="/app/venues/v1" />);
    const image = container.querySelector("img");
    expect(image).toHaveAttribute("src", photo.card);
    expect(image).toHaveAttribute("alt", "");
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
