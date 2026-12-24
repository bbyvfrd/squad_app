// src/components/booking/list-return.test.tsx
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BackToList, ReturnHere } from "./list-return";

const GAME = "/app/games/0197a000-0000-7000-8000-000000000001";
const OTHER_GAME = "/app/games/0197a000-0000-7000-8000-000000000002";
const VENUE = "/app/venues/0197a000-0000-7000-8000-000000000003";
const LISTS = /^\/app(\/(games|venues|search|profile|notifications))?(\?|$)/;

let path = GAME;
vi.mock("next/navigation", () => ({ usePathname: () => path }));

// Opens an item from the page at `from`, a list or another item, as a click on its card does.
function openFrom(from: string, item = GAME) {
  window.history.replaceState(null, "", from);
  const { unmount } = render(
    <ReturnHere inItem={!LISTS.test(from)}>
      <a href={item} onClick={(e) => e.preventDefault()}>
        <span>A card</span>
      </a>
    </ReturnHere>,
  );
  fireEvent.click(screen.getByText("A card"));
  unmount();
  window.history.replaceState(null, "", item);
}
// Where Back leads on `item`.
function back(item = path) {
  path = item;
  const { unmount } = render(<BackToList fallback="/app/games" />);
  const href = screen.getByRole("link", { name: "Back" }).getAttribute("href");
  unmount();
  return href;
}

beforeEach(() => {
  path = GAME;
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
    openFrom("/app/games?city=baku", OTHER_GAME);
    expect(back()).toBe("/app/games");
  });
  it.each(["/app/search?q=sahil&games=10", "/app/profile", "/app/notifications", "/app"])(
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
  it("goes by the filters of the last tap, when an earlier one left the list open", () => {
    window.history.replaceState(null, "", "/app/games?city=baku");
    render(
      <ReturnHere>
        <a href={GAME} onClick={(e) => e.preventDefault()}>
          A card
        </a>
      </ReturnHere>,
    );
    fireEvent.click(screen.getByText("A card")); // into a new tab, say
    window.history.replaceState(null, "", "/app/games?city=ganja");
    fireEvent.click(screen.getByText("A card"));
    expect(back()).toBe("/app/games?city=ganja");
  });
  it.each([
    "https://evil.example/app/games",
    "//evil.example/app/games",
    "javascript:alert(1)",
    "/api/v1/auth/signout",
    "/app/games/../../signin",
    "/app/games/new",
    `${GAME}/requests`,
    7,
  ])("does not follow a stored %s", (list) => {
    openFrom("/app/games?city=baku");
    const [key] = Object.keys(sessionStorage);
    const [, ...items] = JSON.parse(sessionStorage.getItem(key!)!);
    sessionStorage.setItem(key!, JSON.stringify([list, ...items]));
    expect(back()).toBe("/app/games");
    for (const broken of ["not json", "null", "7", "{}"]) {
      sessionStorage.setItem(key!, broken);
      expect(back()).toBe("/app/games");
    }
  });
});

describe("Back on an item opened from another item", () => {
  it("returns to that item, and from there to the list with its filters", () => {
    openFrom("/app/venues?city=baku", VENUE);
    openFrom(VENUE, GAME);
    expect(back(GAME)).toBe(VENUE);
    expect(back(VENUE)).toBe("/app/venues?city=baku");
  });
  it("never goes round: a page already on the way keeps where it was opened from", () => {
    openFrom("/app/venues?city=baku", VENUE);
    openFrom(VENUE, GAME);
    openFrom(GAME, VENUE);
    expect(back(VENUE)).toBe("/app/venues?city=baku");
    openFrom(VENUE, OTHER_GAME);
    openFrom(OTHER_GAME, VENUE);
    expect(back(OTHER_GAME)).toBe(VENUE);
    expect(back(VENUE)).toBe("/app/venues?city=baku");
  });
  it("keeps the venue's way when a game made there leads back to it", () => {
    openFrom("/app/venues?city=baku", VENUE);
    openFrom(GAME, VENUE); // Create game leads to the new game by itself
    expect(back(VENUE)).toBe("/app/venues?city=baku");
    expect(back(GAME)).toBe("/app/games");
  });
  it("ends at the plain list when the first item came from a shared link", () => {
    openFrom(VENUE, GAME);
    openFrom(GAME, VENUE);
    expect(back(GAME)).toBe(VENUE);
    expect(back(VENUE)).toBe("/app/games"); // the fallback
  });
  it("forgets the way once a list is on screen again", () => {
    openFrom("/app/venues?city=baku", VENUE);
    openFrom(VENUE, GAME);
    render(<ReturnHere>a list</ReturnHere>).unmount();
    expect(back(GAME)).toBe("/app/games");
    openFrom(GAME, VENUE);
    expect(back(VENUE)).toBe(GAME);
  });
});
