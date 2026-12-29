// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tap = (name: string | RegExp) => fireEvent.click(button(name));
const step = () => screen.getByRole("progressbar").getAttribute("aria-valuetext");
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

function motion(reduced: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduced,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}
function openAt(address: string) {
  window.history.replaceState(null, "", address);
  render(<WelcomePage />);
}

describe("WelcomePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    sessionStorage.clear();
    motion(false);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("goes through eight steps to sign-up, and tries the request on the way", async () => {
    openAt("/welcome");
    expect(step()).toBe("Step 1 of 8");
    tap("See how it works");
    tap("Continue");
    tap("Continue");
    expect(step()).toBe("Step 4 of 8");
    tap("Request spot");
    expect(screen.getByText("Request sent to Elvin")).toBeInTheDocument();
    tap("Waiting for Elvin"); // changes nothing
    await wait(1600);
    expect(screen.getByText("Elvin approved your request")).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    tap("Continue");
    tap("Continue");
    tap("Continue");
    tap("Continue");
    expect(step()).toBe("Step 8 of 8");
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    tap("Create account");
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/signup");
  });

  it("can be skipped, and offers log in, with the game of an invite link kept", () => {
    openAt("/welcome?next=%2Fapp%2Fgames%2F1");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/signin?next=%2Fapp%2Fgames%2F1",
    );
    tap("Skip");
    expect(router.push).toHaveBeenCalledWith("/signup?next=%2Fapp%2Fgames%2F1");
  });

  it("plays the first scene once, from the chat to a full game", async () => {
    openAt("/welcome");
    expect(screen.queryByText("I lost count")).toBeNull();
    for (let i = 0; i < 10; i++) await wait(1300);
    expect(screen.getByText("I lost count")).toBeInTheDocument();
    expect(screen.getByText("10 of 10")).toBeInTheDocument();
  });

  it("shows the end of a scene at once with reduced motion", () => {
    motion(true);
    openAt("/welcome");
    expect(screen.getByText("10 of 10")).toBeInTheDocument();
  });

  it("uses the first sport picked in the next steps, and keeps the picks", () => {
    openAt("/welcome#sports");
    tap("Tennis");
    tap("Padel");
    expect(button("Tennis")).toHaveAttribute("aria-pressed", "true");
    tap("Tennis"); // taken back
    expect(sessionStorage.getItem("squad.picked-sports")).toBe("padel");
    tap("Continue");
    expect(screen.getByText("Padel doubles")).toBeInTheDocument();
  });

  it("moves to the map by itself, unless someone chose a view", async () => {
    openAt("/welcome#find");
    const chosen = () => screen.getByRole("radio", { checked: true }).textContent;
    expect(chosen()).toBe("List");
    await wait(1500);
    await wait(2200);
    expect(chosen()).toBe("Map");
    fireEvent.click(screen.getByRole("radio", { name: "List" }));
    expect(chosen()).toBe("List");
  });

  it("answers requests: a declined one stays out, and a full game has a waitlist", () => {
    openAt("/welcome#approve");
    expect(screen.getByRole("status")).toHaveTextContent("8 of 10 confirmed");
    tap("Decline Leyla");
    expect(screen.getByText("Declined")).toBeInTheDocument();
    tap("Approve Kamran");
    expect(screen.queryByText("Waitlist")).toBeNull();
    tap("Approve Aysel");
    expect(screen.getByRole("status")).toHaveTextContent("10 of 10 confirmed");
    cleanup();

    openAt("/welcome#approve");
    tap("Approve Leyla");
    tap("Approve Kamran");
    expect(screen.getByText("Waitlist")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve Aysel" })).toBeNull();
  });

  it("goes back a step: from the middle, by Back in the app and by a swipe", async () => {
    vi.useRealTimers(); // jsdom's own history waits for a real one
    openAt("/welcome#account");
    tap("Back");
    expect(step()).toBe("Step 7 of 8");
    const swipe = (from: number, to: number) => {
      fireEvent.touchStart(heading(), { touches: [{ clientX: from, clientY: 300 }] });
      fireEvent.touchEnd(heading(), { changedTouches: [{ clientX: to, clientY: 310 }] });
    };
    swipe(200, 100);
    expect(step()).toBe("Step 8 of 8");
    swipe(100, 200);
    await waitFor(() => expect(step()).toBe("Step 7 of 8"));
    swipe(5, 200); // from the edge: the phone's own Back
    expect(step()).toBe("Step 7 of 8");
  });

  it("goes back one step for two quick taps, and doesn't leave", async () => {
    vi.useRealTimers();
    openAt("/welcome?twice");
    tap("See how it works");
    tap("Continue");
    const back = vi.spyOn(window.history, "back");
    fireEvent.click(button("Back"));
    fireEvent.click(button("Back"));
    await waitFor(() => expect(step()).toBe("Step 2 of 8"));
    expect(back).toHaveBeenCalledOnce();
    back.mockRestore();
  });

  it("opens at the first step for an unknown address", () => {
    openAt("/welcome#nothing");
    expect(step()).toBe("Step 1 of 8");
  });
});
