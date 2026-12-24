// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth/client";
import { turnOff } from "@/lib/notifications/device";
import { AccountSettings } from "./account-settings";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const setTheme = vi.hoisted(() => vi.fn());
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light", setTheme }) }));
vi.mock("@/lib/auth/client", () => ({ authClient: { signOut: vi.fn() } }));
vi.mock("@/lib/notifications/device", () => ({ turnOff: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(turnOff).mockResolvedValue();
});

const show = () => render(<AccountSettings side="/app" />);
const signOut = () => screen.getByRole("button", { name: "Sign out" });

describe("AccountSettings sign out", () => {
  it("leaves for the welcome screen once the session is closed", async () => {
    vi.mocked(authClient.signOut).mockResolvedValue();
    show();
    fireEvent.click(signOut());
    expect(signOut()).toBeDisabled();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/welcome"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(signOut()).toBeDisabled(); // held through the navigation
  });

  it("ends this device's notifications with the session, and leaves even if that fails", async () => {
    vi.mocked(authClient.signOut).mockResolvedValue();
    vi.mocked(turnOff).mockRejectedValue(new Error("no service worker"));
    show();
    fireEvent.click(signOut());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/welcome"));
    expect(turnOff).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the server refuses", new Error("Something went wrong")],
    ["offline", new TypeError("Failed to fetch")],
  ])("stays, says so and allows another try when %s", async (_, error) => {
    vi.mocked(authClient.signOut).mockRejectedValueOnce(error).mockResolvedValueOnce();
    show();
    fireEvent.click(signOut());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("You're still signed in");
    expect(alert).toHaveTextContent("Check your connection, then try again.");
    expect(router.replace).not.toHaveBeenCalled();
    expect(turnOff).not.toHaveBeenCalled();
    expect(signOut()).toBeEnabled();

    fireEvent.click(signOut());
    expect(screen.queryByRole("alert")).toBeNull();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/welcome"));
  });
});

describe("AccountSettings theme", () => {
  it("shows the theme in use and switches to the other", () => {
    show();
    expect(screen.getByRole("radio", { name: "Light" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(setTheme).toHaveBeenCalledWith("dark");
  });
});
