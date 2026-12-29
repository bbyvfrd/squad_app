// src/components/venues/venue-card.test.tsx
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { VenuePhoto, VenueSummary } from "@/lib/venues/types";
import { VenueBigCard, VenueCard } from "./venue-card";

const VENUE: VenueSummary = {
  id: "v1",
  name: "Union Sports Centre",
  sports: ["football", "basketball", "tennis", "volleyball"],
  city: { key: "baku", name: "Baku" },
  address: "90 Union Avenue, Xətai",
  price: { amount: 70, unit: "hour" },
  photos: [],
  point: null,
};

const photo = (id: string): VenuePhoto => ({
  id,
  card: `/${id}/card`,
  wide: `/${id}/wide`,
  page: `/${id}/page`,
});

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
    render(<VenueCard venue={{ ...VENUE, sports: ["football", "tennis", "gym"] }} href="/v1" />);
    expect(screen.getByText("Football, Tennis, Gym / Fitness")).toBeInTheDocument();
  });
  it("shows the first photo when there is one, and lets the card name the venue", () => {
    const photos = [photo("p1"), photo("p2")];
    const { container } = render(<VenueCard venue={{ ...VENUE, photos }} href="/app/venues/v1" />);
    const images = container.querySelectorAll("img");
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute("src", "/p1/card");
    expect(images[0]).toHaveAttribute("alt", "");
  });
  it("has no price line without a price", () => {
    render(<VenueCard venue={{ ...VENUE, price: null }} href="/v1" />);
    expect(screen.queryByText(/From/)).toBeNull();
  });
});

describe("VenueBigCard", () => {
  const big = (over: Partial<VenueSummary> = {}, href?: string) =>
    render(
      <VenueBigCard venue={{ ...VENUE, ...over }} href={href}>
        <button type="button">More</button>
      </VenueBigCard>,
    );
  it("is one link for a screen reader, though the photos lead there too", () => {
    const { container } = big({ photos: [photo("p1"), photo("p2")] }, "/app/venues/v1");
    const card = screen.getByRole("link");
    expect(card).toHaveAccessibleName(/^Union Sports Centre/);
    expect(card).toHaveTextContent("From 70 ₼ / hour");
    const links = [...container.querySelectorAll("a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/app/venues/v1", "/app/venues/v1"]);
    expect(links[0]).toHaveAttribute("tabindex", "-1");
    expect(screen.getAllByRole("button")).toHaveLength(1); // the arrows are for a mouse only
  });
  it("fetches the first photo only, until someone reaches for the others", () => {
    const { container } = big({ photos: [photo("p1"), photo("p2"), photo("p3")] }, "/v1");
    const fetched = () => [...container.querySelectorAll("img")].map((i) => i.getAttribute("src"));
    expect(fetched()).toEqual(["/p1/wide"]);
    fireEvent.pointerEnter(container.querySelector(".vv-strip")!);
    expect(fetched()).toEqual(["/p1/wide", "/p2/wide"]);
  });
  it("draws the court of the first sport without a photo, with a tile for each sport", () => {
    const { container } = big({}, "/v1");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".sqapp-sport-court")).toBeInTheDocument();
    expect(container.querySelectorAll(".sqapp-sport-glyph")).toHaveLength(4);
    expect(container.querySelector(".vv-dots")).toBeNull();
  });
  it("is a plain block without an address to go to", () => {
    big();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Union Sports Centre")).toBeInTheDocument();
  });
});
