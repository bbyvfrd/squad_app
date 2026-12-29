// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
// next/link needs the App Router context; render it as a plain anchor here.
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

import WelcomePage from "./page";

const heading = () => screen.getByRole("heading", { level: 1 });
const button = (name: string) => screen.getByRole("button", { name });
const scene = () => screen.getByRole("progressbar").getAttribute("aria-valuetext");

function openAt(address: string) {
  window.history.replaceState(null, "", address);
  const { container } = render(<WelcomePage />);
  const film = container.querySelector(".film")!;
  const surface = container.querySelector(".film-halves")!;
  surface.setPointerCapture = vi.fn();
  vi.spyOn(surface, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 390, 600));
  return {
    film,
    // The bar of the scene is full, which is what moves the film on. jsdom has no CSS animations,
    // so React listens for the prefixed name there.
    sceneEnds: () =>
      fireEvent(
        container.querySelector(".is-now")!,
        new Event("webkitAnimationEnd", { bubbles: true }),
      ),
    press: (x: number) => fireEvent.pointerDown(surface, { clientX: x, button: 0 }),
    release: (x: number) => fireEvent.pointerUp(surface, { clientX: x }),
  };
}

describe("WelcomePage", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("plays eight scenes by itself and rests on the last one", () => {
    const { sceneEnds } = openAt("/welcome");
    expect(heading()).toHaveTextContent("Who's in? Nobody knows");
    expect(scene()).toBe("Scene 1 of 8");
    for (let i = 0; i < 7; i++) sceneEnds();
    expect(heading()).toHaveTextContent("Eight sports One SQUAD");
    sceneEnds();
    expect(scene()).toBe("Scene 8 of 8");
  });

  it("has nothing that looks like using the app, only the film's own controls", () => {
    const { sceneEnds } = openAt("/welcome");
    for (let i = 1; i <= 8; i++) {
      expect(scene()).toBe(`Scene ${i} of 8`);
      expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual([
        "Previous scene",
        "Next scene",
        "Pause",
        "Next",
        null, // Create account
      ]);
      expect(screen.getAllByRole("link")).toHaveLength(1); // Log in
      sceneEnds();
    }
  });

  it("goes on with a tap, and back with a tap on the left", () => {
    const { press, release } = openAt("/welcome");
    press(300);
    release(302);
    expect(scene()).toBe("Scene 2 of 8");
    press(40);
    release(40);
    expect(scene()).toBe("Scene 1 of 8");
    press(40);
    release(40); // nothing before it
    expect(scene()).toBe("Scene 1 of 8");
  });

  it("follows a swipe, wherever it starts", () => {
    const { press, release } = openAt("/welcome");
    press(120);
    release(20);
    expect(scene()).toBe("Scene 2 of 8");
    press(250);
    release(350);
    expect(scene()).toBe("Scene 1 of 8");
  });

  it("pauses while a finger holds it, and stays on the scene", () => {
    const { film, press, release } = openAt("/welcome");
    const now = vi.spyOn(Event.prototype, "timeStamp", "get");
    now.mockReturnValue(1000);
    press(300);
    expect(film).toHaveClass("is-paused");
    now.mockReturnValue(2000);
    release(300);
    expect(film).not.toHaveClass("is-paused");
    expect(scene()).toBe("Scene 1 of 8");
  });

  it("pauses and plays with the button", () => {
    const { film } = openAt("/welcome");
    fireEvent.click(button("Pause"));
    expect(film).toHaveClass("is-paused");
    fireEvent.click(button("Play"));
    expect(film).not.toHaveClass("is-paused");
  });

  it("moves with a keyboard", () => {
    openAt("/welcome");
    expect(button("Previous scene")).toBeDisabled();
    fireEvent.click(button("Next scene"), { detail: 0 });
    expect(scene()).toBe("Scene 2 of 8");
    fireEvent.click(button("Previous scene"), { detail: 0 });
    expect(scene()).toBe("Scene 1 of 8");
  });

  it("leads to sign-up and log in from the start, and keeps where the visitor was going", () => {
    openAt("/welcome?next=%2Fapp%2Fg%2Fabc");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/signin?next=%2Fapp%2Fg%2Fabc",
    );
    fireEvent.click(button("Create account"));
    expect(router.push).toHaveBeenCalledWith("/signup?next=%2Fapp%2Fg%2Fabc");
  });
});
