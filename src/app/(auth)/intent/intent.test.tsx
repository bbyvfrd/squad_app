// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import { profileClient } from "@/lib/profile/client";

// next/navigation has no provider in jsdom: stub the router.
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/profile/client", () => ({ profileClient: { update: vi.fn() } }));

import { newPage } from "@/components/auth/use-leave";
import IntentPage from "./page";

const open = vi.spyOn(newPage, "open");

const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("IntentPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    open.mockImplementation(() => {});
    window.history.replaceState(null, "", "/intent");
    sessionStorage.clear();
  });

  it("offers the eight sports and two sets of avatars, with none picked", () => {
    render(<IntentPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("How will you use SQUAD?");
    const chips = screen
      .getAllByRole("button")
      .filter((b) => b.getAttribute("aria-pressed") !== null);
    expect(chips).toHaveLength(10);
    for (const chip of chips) expect(chip).toHaveAttribute("aria-pressed", "false");
  });

  it("offers venue owners their own way in", () => {
    render(<IntentPage />);
    const link = screen.getByRole("link", { name: /own or run a venue\?/i });
    expect(link).toHaveAttribute("href", "/venue/setup");
    expect(link).toHaveTextContent("Set up a venue account and list it");
  });

  it("keeps the game of an invite link on the way back and to a venue account", () => {
    window.history.replaceState(null, "", "/intent?next=%2Fapp%2Fgames%2F1");
    render(<IntentPage />);
    expect(screen.getByRole("link", { name: /own or run a venue\?/i })).toHaveAttribute(
      "href",
      "/venue/setup?next=%2Fapp%2Fgames%2F1",
    );
    tap("Back");
    expect(push).toHaveBeenCalledWith("/signup?next=%2Fapp%2Fgames%2F1");
  });

  it("saves the picked sports, then goes Home", async () => {
    vi.mocked(profileClient.update).mockResolvedValue();
    render(<IntentPage />);
    tap("Padel");
    tap("Tennis");
    tap("Football");
    tap("Tennis"); // taken back
    tap(/continue/i);
    await waitFor(() => expect(open).toHaveBeenCalledExactlyOnceWith("/app"));
    expect(profileClient.update).toHaveBeenCalledExactlyOnceWith({
      sports: ["padel", "football"],
    });
  });

  it("starts with the sports picked in the introduction", async () => {
    vi.mocked(profileClient.update).mockResolvedValue();
    sessionStorage.setItem("squad.picked-sports", "padel,chess,running");
    render(<IntentPage />);
    const pressed = (name: string) => screen.getByRole("button", { name, pressed: true });
    expect(pressed("Padel")).toBeInTheDocument();
    expect(pressed("Running")).toBeInTheDocument();
    tap("Running");
    tap(/continue/i);
    await waitFor(() => expect(open).toHaveBeenCalledExactlyOnceWith("/app"));
    expect(profileClient.update).toHaveBeenCalledExactlyOnceWith({ sports: ["padel"] });
  });

  it("gives an avatar from the set they pick, shows it and saves it", async () => {
    vi.mocked(profileClient.update).mockResolvedValue();
    render(<IntentPage />);
    const face = (name: string) =>
      screen.getByRole("button", { name }).querySelector("img")!.getAttribute("src");
    tap("Man");
    expect(face("Man")).toMatch(/^\/avatars\/man-\d\.svg$/);
    tap("Woman"); // instead
    expect(screen.getByRole("button", { name: "Man" })).toHaveAttribute("aria-pressed", "false");
    const [, avatar] = face("Woman")!.match(/^\/avatars\/(woman-\d)\.svg$/)!;
    tap(/continue/i);
    await waitFor(() => expect(open).toHaveBeenCalledExactlyOnceWith("/app"));
    expect(profileClient.update).toHaveBeenCalledExactlyOnceWith({ avatar });
  });

  it("can take the avatar back", () => {
    render(<IntentPage />);
    tap("Man");
    tap("Man");
    tap(/continue/i);
    expect(open).toHaveBeenCalledTimes(1);
    expect(profileClient.update).not.toHaveBeenCalled();
  });

  it("saves nothing without a pick, and never with Skip", () => {
    render(<IntentPage />);
    tap(/continue/i);
    expect(open).toHaveBeenCalledTimes(1);
    tap("Padel");
    tap("Skip");
    expect(open).toHaveBeenCalledTimes(2);
    expect(profileClient.update).not.toHaveBeenCalled();
  });

  it("goes on to the game an invite link was for", () => {
    window.history.replaceState(null, "", "/intent?next=%2Fapp%2Fgames%2F1");
    render(<IntentPage />);
    tap("Skip");
    expect(open).toHaveBeenCalledWith("/app/games/1");
  });

  it.each([
    [new TypeError("Failed to fetch"), /not saved\. Try again, or skip/],
    [new ApiClientError("WRONG_ACCOUNT_TYPE", 403, "This account can't do that."), /can't do that/],
  ])("stays and says so when saving fails (%s)", async (error, text) => {
    vi.mocked(profileClient.update).mockRejectedValue(error);
    render(<IntentPage />);
    tap("Padel");
    tap(/continue/i);
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(open).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Padel" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /continue/i })).toBeEnabled();
  });
});
