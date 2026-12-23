// src/components/booking/client-chrome.test.tsx
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientChrome } from "./client-chrome";

let pathname = "/app";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const show = (showVenues: boolean) =>
  render(<ClientChrome showVenues={showVenues}>content</ClientChrome>);
const tabs = () =>
  within(screen.getByRole("navigation", { name: "Primary" }))
    .getAllByRole("link")
    .map((a) => a.getAttribute("href"));

beforeEach(() => {
  pathname = "/app";
});

describe("ClientChrome tabs", () => {
  it("are Home, Games, Venues and Profile when there is a venue to see", () => {
    show(true);
    expect(tabs()).toEqual(["/app", "/app/games", "/app/venues", "/app/profile"]);
  });
  it("are Home, Games and Profile when there is none", () => {
    show(false);
    expect(tabs()).toEqual(["/app", "/app/games", "/app/profile"]);
  });
  it("mark Venues as current on its list", () => {
    pathname = "/app/venues";
    show(true);
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent("Venues");
  });
  it("mark Profile as current on it", () => {
    pathname = "/app/profile";
    show(false);
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent("Profile");
  });
  it("stay on the venues list without its own tab, so its visitor can leave", () => {
    pathname = "/app/venues";
    show(false);
    expect(tabs()).toEqual(["/app", "/app/games", "/app/profile"]);
  });
  it("are hidden on a venue's page", () => {
    pathname = "/app/venues/019b4a00-0000-7000-8000-000000000001";
    show(true);
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
