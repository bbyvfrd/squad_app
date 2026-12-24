// src/components/booking/client-chrome.test.tsx
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientChrome } from "./client-chrome";

let pathname = "/app";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const show = () => render(<ClientChrome>content</ClientChrome>);
const tabs = () =>
  within(screen.getByRole("navigation", { name: "Primary" }))
    .getAllByRole("link")
    .map((a) => a.getAttribute("href"));

beforeEach(() => {
  pathname = "/app";
});

describe("ClientChrome tabs", () => {
  it("are always Home, Games, Venues and Profile", () => {
    show();
    expect(tabs()).toEqual(["/app", "/app/games", "/app/venues", "/app/profile"]);
  });
  it.each([
    ["Venues", "/app/venues"],
    ["Profile", "/app/profile"],
  ])("mark %s as current on it", (label, path) => {
    pathname = path;
    show();
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(label);
  });
  it("are hidden on a venue's page", () => {
    pathname = "/app/venues/019b4a00-0000-7000-8000-000000000001";
    show();
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
