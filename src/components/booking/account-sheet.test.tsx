// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth/client";
import { AccountSheet } from "./account-sheet";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light" }) }));
vi.mock("@/components/ui/theme-toggle", () => ({ ThemeChoice: () => null }));
vi.mock("@/lib/auth/client", () => ({ authClient: { signOut: vi.fn() } }));

// jsdom has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
beforeEach(() => vi.resetAllMocks());

const show = () =>
  render(<AccountSheet open onClose={vi.fn()} name="Farid" email="farid@example.com" />);
const signOut = () => screen.getByRole("button", { name: "Sign out" });

describe("AccountSheet sign out", () => {
  it("leaves for the welcome screen once the session is closed", async () => {
    vi.mocked(authClient.signOut).mockResolvedValue();
    show();
    fireEvent.click(signOut());
    expect(signOut()).toBeDisabled();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/welcome"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(signOut()).toBeDisabled(); // held through the navigation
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
    expect(signOut()).toBeEnabled();

    fireEvent.click(signOut());
    expect(screen.queryByRole("alert")).toBeNull();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/welcome"));
  });
});
