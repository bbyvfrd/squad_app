// src/components/booking/client-chrome.test.tsx
// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientChrome } from "./client-chrome";

let pathname = "/app";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const show = (showVenues: boolean) =>
  act(async () => {
    render(<ClientChrome showVenues={Promise.resolve(showVenues)}>content</ClientChrome>);
  });
const tabs = () =>
  within(screen.getByRole("navigation", { name: "Primary" }))
    .getAllByRole("link")
    .map((a) => a.getAttribute("href"));

beforeEach(() => {
  pathname = "/app";
});

describe("ClientChrome tabs", () => {
  it("are Home, Games, Venues and Profile when there is a venue to see", async () => {
    await show(true);
    expect(tabs()).toEqual(["/app", "/app/games", "/app/venues", "/app/profile"]);
  });
  it("are Home, Games and Profile when there is none", async () => {
    await show(false);
    expect(tabs()).toEqual(["/app", "/app/games", "/app/profile"]);
  });
  it("mark Venues as current on its list", async () => {
    pathname = "/app/venues";
    await show(true);
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent("Venues");
  });
  it("mark Profile as current on it", async () => {
    pathname = "/app/profile";
    await show(false);
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent("Profile");
  });
  it("stay on the venues list without its own tab, so its visitor can leave", async () => {
    pathname = "/app/venues";
    await show(false);
    expect(tabs()).toEqual(["/app", "/app/games", "/app/profile"]);
  });
  it("are hidden on a venue's page", async () => {
    pathname = "/app/venues/019b4a00-0000-7000-8000-000000000001";
    await show(true);
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
