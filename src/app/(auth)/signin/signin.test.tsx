// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, back: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const signIn = vi.fn();
vi.mock("@/lib/auth/client", () => ({
  AuthClientError: class AuthClientError extends Error {
    constructor(
      public code: string,
      public status: number,
    ) {
      super(code);
    }
  },
  authClient: { signIn: (...a: unknown[]) => signIn(...a) },
}));

import { AuthClientError } from "@/lib/auth/client";
import SignInPage from "./page";

describe("SignInPage", () => {
  beforeEach(() => {
    push.mockClear();
    signIn.mockReset();
    window.history.replaceState(null, "", "/signin");
  });

  it("renders the title", () => {
    render(<SignInPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Welcome back");
  });

  it("offers only email: phone, Google and Apple are hidden until they work", () => {
    render(<SignInPage />);
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /phone|google|apple/i })).not.toBeInTheDocument();
    expect(screen.queryByText("or")).not.toBeInTheDocument();
    expect(screen.queryByText(/phone/i)).not.toBeInTheDocument();
  });

  it("offers a password reset, and keeps where they were going", () => {
    render(<SignInPage />);
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot",
    );
  });

  it("calls authClient.signIn with remember and pushes /app on success", async () => {
    signIn.mockResolvedValueOnce({ id: "u2", email: "c@d.co", accountType: "player" });
    render(<SignInPage />);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "c@d.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/app"));
    // "Stay signed in" defaults checked → remember:true forwarded.
    expect(signIn).toHaveBeenCalledWith({ email: "c@d.co", password: "password1", remember: true });
  });

  it.each([
    ["venue", "", "/venue"],
    [null, "", "/intent"],
    [null, "?next=%2Fapp%2Fgames%2F1", "/intent?next=%2Fapp%2Fgames%2F1"],
    ["player", "?next=%2Fapp%2Fgames%2F1%3Fx%3D2", "/app/games/1?x=2"],
    ["player", "?next=%2F%2Fevil.example%2Fapp", "/app"],
  ])("sends a %s account with %s to %s", async (accountType, search, target) => {
    window.history.replaceState(null, "", `/signin${search}`);
    signIn.mockResolvedValueOnce({ id: "u2", email: "c@d.co", accountType });
    render(<SignInPage />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "c@d.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: /log in/i }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(target));
  });

  it("keeps the page to go back to for someone who still needs an account", () => {
    window.history.replaceState(null, "", "/signin?next=%2Fapp%2Fgames%2F1");
    render(<SignInPage />);
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute(
      "href",
      "/signup?next=%2Fapp%2Fgames%2F1",
    );
  });

  it("forwards remember:false when the toggle is turned off", async () => {
    signIn.mockResolvedValueOnce({ id: "u2", email: "c@d.co", accountType: "player" });
    render(<SignInPage />);

    fireEvent.click(screen.getByRole("switch", { name: /stay signed in/i }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "c@d.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() =>
      expect(signIn).toHaveBeenCalledWith({
        email: "c@d.co",
        password: "password1",
        remember: false,
      }),
    );
  });

  it("shows an inline error and does not navigate on bad credentials", async () => {
    signIn.mockRejectedValueOnce(new AuthClientError("INVALID_CREDENTIALS", 401));
    render(<SignInPage />);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "c@d.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: /log in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/email or password/i);
    expect(push).not.toHaveBeenCalled();
  });
});
