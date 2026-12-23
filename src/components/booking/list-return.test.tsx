// src/components/booking/list-return.test.tsx
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BackToList, ReturnHere } from "./list-return";

let path = "/app/games/g1";
vi.mock("next/navigation", () => ({ usePathname: () => path }));

// Opens an item from the list at `list`, as a click on its card does.
function openFrom(list: string, item = "/app/games/g1") {
  window.history.replaceState(null, "", list);
  const { unmount } = render(
    <ReturnHere>
      <a href={item} onClick={(e) => e.preventDefault()}>
        <span>A card</span>
      </a>
    </ReturnHere>,
  );
  fireEvent.click(screen.getByText("A card"));
  unmount();
  window.history.replaceState(null, "", item);
}
function back() {
  const { unmount } = render(<BackToList fallback="/app/games" />);
  const href = screen.getByRole("link", { name: "Back" }).getAttribute("href");
  unmount();
  return href;
}

beforeEach(() => {
  path = "/app/games/g1";
  sessionStorage.clear();
});

describe("Back on an item opened from a list", () => {
  it("returns to the list as it was, also after a reload", () => {
    openFrom("/app/games?city=baku&day=2026-12-26");
    expect(back()).toBe("/app/games?city=baku&day=2026-12-26");
    expect(back()).toBe("/app/games?city=baku&day=2026-12-26");
  });
  it("is the plain list for an item opened any other way", () => {
    expect(back()).toBe("/app/games");
    openFrom("/app/games?city=baku", "/app/games/g2");
    expect(back()).toBe("/app/games"); // this is g1
  });
  it.each(["/app/search?q=sahil&games=10", "/app/profile", "/app"])(
    "returns to %s as well",
    (screenAddress) => {
      openFrom(screenAddress);
      expect(back()).toBe(screenAddress);
    },
  );
  it("goes by the screen My games was opened from last", () => {
    path = "/app/my-games";
    openFrom("/app/profile", "/app/my-games?role=playing&when=past");
    expect(back()).toBe("/app/profile");
    openFrom("/app", "/app/my-games?role=playing");
    expect(back()).toBe("/app");
  });
  it("forgets once a list is on screen again", () => {
    openFrom("/app/games?city=baku");
    render(<ReturnHere>a list</ReturnHere>).unmount();
    expect(back()).toBe("/app/games");
  });
  it.each([
    "https://evil.example/app/games",
    "//evil.example/app/games",
    "javascript:alert(1)",
    "/api/v1/auth/signout",
    "/app/games/../../signin",
    7,
  ])("does not follow a stored %s", (list) => {
    openFrom("/app/games?city=baku");
    const [key] = Object.keys(sessionStorage);
    const saved = JSON.parse(sessionStorage.getItem(key!)!);
    sessionStorage.setItem(key!, JSON.stringify({ ...saved, list }));
    expect(back()).toBe("/app/games");
    sessionStorage.setItem(key!, "not json");
    expect(back()).toBe("/app/games");
  });
});
