// src/components/venues/venue-view.test.tsx
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { VenueDetail } from "@/lib/venues/types";
import { VenueView } from "./venue-view";

const venue: VenueDetail = {
  id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
  name: "Sahil Park",
  sports: ["football", "volleyball", "running"],
  city: { key: "baku", name: "Baku" },
  address: "12 Shore Street, Sabail",
  phone: "+994005550101",
  price: { amount: 80, unit: "hour" },
  photo: null,
  point: null,
  googlePlace: null,
  description: "Two outdoor turf pitches.\nThe gate is on the park side.",
  updatedAt: "2026-05-28T09:00:00.000Z",
};
const show = (over: Partial<VenueDetail> = {}) =>
  render(<VenueView venue={{ ...venue, ...over }} backHref="/app/venues" />);

describe("VenueView", () => {
  it("shows the photo in place of the sport symbols, and no picture without one", () => {
    const photo = { card: "/photo?size=card", page: "/photo?size=page" };
    const { unmount } = show({ photo });
    expect(screen.getByAltText("Photo of Sahil Park")).toHaveAttribute("src", photo.page);
    unmount();
    show();
    expect(screen.queryByRole("img", { name: /photo/i })).toBeNull();
  });
  it("shows the listing", () => {
    show();
    expect(screen.getByRole("heading", { level: 1, name: "Sahil Park" })).toBeInTheDocument();
    for (const text of [
      "Football",
      "Volleyball",
      "Running",
      "12 Shore Street, Sabail",
      "Baku",
      "From 80 ₼ / hour",
      "Check the price with the venue",
      "Updated 28 May 2026",
      "SQUAD doesn't book venues. The organizer arranges it with the venue directly.",
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByRole("heading", { name: "About this venue" })).toBeInTheDocument();
    expect(screen.getByText(/two outdoor turf pitches/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/app/venues");
  });
  it("calls the venue from its phone number", () => {
    show();
    const link = screen.getByRole("link", { name: /\+994 00 555 01 01/ });
    expect(link).toHaveAttribute("href", "tel:+994005550101");
    expect(link).toHaveAccessibleName("+994 00 555 01 01 Call the venue");
  });
  it("leaves out a price and a description that are not set", () => {
    show({ price: null, description: null });
    expect(screen.queryByText(/₼/)).not.toBeInTheDocument();
    expect(screen.queryByText("Check the price with the venue")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "About this venue" })).not.toBeInTheDocument();
  });
  it("draws up to four sports in the header and names them all below", () => {
    const { container } = show({
      sports: ["football", "basketball", "tennis", "volleyball", "padel"],
    });
    expect(container.querySelectorAll(".sqapp-sport-glyph")).toHaveLength(4);
    expect(screen.getByText("Padel")).toBeInTheDocument();
  });
});

describe("the way to a venue", () => {
  it("is a search for its name and address without an exact spot", () => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true; // jsdom has none
    };
    show();
    fireEvent.click(screen.getByRole("button", { name: "Find on a map" }));
    expect(screen.getByRole("link", { name: "Waze" })).toHaveAttribute(
      "href",
      "https://waze.com/ul?q=Sahil+Park%2C+12+Shore+Street%2C+Sabail%2C+Baku",
    );
  });
});

describe("VenueView as the owner's preview", () => {
  const preview = (over: Partial<VenueDetail> = {}) => {
    const onBack = vi.fn();
    render(
      <VenueView
        venue={{ ...venue, ...over, updatedAt: null }}
        preview
        onBack={onBack}
        actions={<button type="button">Edit</button>}
      />,
    );
    return onBack;
  };
  it("says what it is, and that it is up to date", () => {
    preview();
    expect(screen.getByText("Preview.").parentElement).toHaveTextContent(
      "Preview. This is what players see.",
    );
    expect(screen.getByText("Updated today")).toBeInTheDocument();
    expect(screen.getByText("Open games at your venue appear here.")).toBeInTheDocument();
  });
  it("has nothing to tap but Back and its own actions, also with a map", () => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    const onBack = preview({ point: { lat: 40.4, lng: 49.85 } });
    expect(screen.getByText("+994 00 555 01 01")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });
});
