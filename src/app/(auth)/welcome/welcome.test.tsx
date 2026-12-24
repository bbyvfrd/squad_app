// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn() }));
// jsdom has no WebGL, so the renderer is a stub that records what each stage asks for.
const stage = vi.hoisted(() => ({ mountStage: vi.fn(), unmount: vi.fn() }));

// next/navigation's useRouter has no provider in jsdom — stub it.
vi.mock("next/navigation", () => ({ useRouter: () => router }));
// next/link needs the App Router context; render it as a plain anchor here.
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/components/auth/onboarding/stage-renderer", () => ({ mountStage: stage.mountStage }));

import WelcomePage from "./page";

const heading = () => screen.getByRole("heading", { level: 1 });
const next = () => fireEvent.click(screen.getByRole("button", { name: /next/i }));
const shownTag = () => document.querySelector(".ob-tag-item.is-on");
/** The events handed to the renderer by the latest stage. */
const events = () => stage.mountStage.mock.lastCall![2];

describe("WelcomePage carousel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stage.mountStage.mockReturnValue(stage.unmount);
  });
  afterEach(cleanup);

  it("walks through the three slides, one scene each", async () => {
    render(<WelcomePage />);
    expect(heading()).toHaveTextContent("Find games in your city");
    await waitFor(() => expect(stage.mountStage.mock.lastCall?.[1]).toBe("planet"));

    next();
    expect(heading()).toHaveTextContent("Claim your spot in one tap");
    await waitFor(() => expect(stage.mountStage.mock.lastCall?.[1]).toBe("locker"));
    expect(stage.unmount).toHaveBeenCalledTimes(1);

    next();
    expect(heading()).toHaveTextContent("Run a squad that shows up");
    await waitFor(() => expect(stage.mountStage.mock.lastCall?.[1]).toBe("weekly"));
    expect(screen.queryByRole("button", { name: /next|skip/i })).toBeNull();
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/signin");
    fireEvent.click(screen.getByRole("button", { name: /get started/i }));
    expect(router.push).toHaveBeenCalledWith("/signup");
  });

  it("changes the chip with the scene's phase, and starts over on the next slide", async () => {
    render(<WelcomePage />);
    expect(shownTag()).toHaveTextContent("Football · Tue 20:00");
    await waitFor(() => expect(stage.mountStage).toHaveBeenCalled());

    act(() => events().onPhase(3));
    expect(shownTag()).toHaveTextContent("Volleyball · Sun 18:30");

    next();
    expect(shownTag()).toHaveTextContent("9 / 10 spots filled");
  });

  it("falls back to the mark when there is no WebGL", async () => {
    render(<WelcomePage />);
    await waitFor(() => expect(stage.mountStage).toHaveBeenCalled());
    act(() => events().onState("flat"));
    expect(document.querySelector(".ob-stage")).toHaveClass("is-flat");
  });

  it("goes to the next and previous slide on a swipe", () => {
    render(<WelcomePage />);
    const swipe = (from: number, to: number) => {
      fireEvent.touchStart(heading(), { touches: [{ clientX: from }] });
      fireEvent.touchEnd(heading(), { changedTouches: [{ clientX: to }] });
    };
    swipe(200, 100);
    expect(heading()).toHaveTextContent("Claim your spot in one tap");
    swipe(100, 200);
    expect(heading()).toHaveTextContent("Find games in your city");
  });
});
