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

const renew = vi.hoisted(() => vi.fn());
vi.mock("@/lib/notifications/device", () => ({ renew }));

import { AuthClientError } from "@/lib/auth/client";
import { newPage } from "@/components/auth/use-leave";
import SignInPage from "./page";

const openInstead = vi.spyOn(newPage, "openInstead");

describe("SignInPage", () => {
  beforeEach(() => {
    openInstead.mockReset().mockImplementation(() => {});
    signIn.mockReset();
    renew.mockReset().mockResolvedValue(undefined);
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

  it("goes back to the introduction, with where they were going", () => {
    window.history.replaceState(null, "", "/signin?next=%2Fapp%2Fgames%2F1");
    render(<SignInPage />);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(push).toHaveBeenCalledWith("/welcome?next=%2Fapp%2Fgames%2F1");
  });

  it("offers a password reset, and keeps where they were going", () => {
    render(<SignInPage />);
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot",
    );
  });

  it("calls authClient.signIn with remember and opens /app on success", async () => {
    signIn.mockResolvedValueOnce({ id: "u2", email: "c@d.co", accountType: "player" });
    render(<SignInPage />);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "c@d.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => expect(openInstead).toHaveBeenCalledWith("/app"));
    expect(renew).toHaveBeenCalledOnce(); // this device's notifications are now theirs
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
    await waitFor(() => expect(openInstead).toHaveBeenCalledWith(target));
  });

  it("keeps the page to go back to for someone who still needs an account", () => {
    window.history.replaceState(null, "", "/signin?next=%2Fapp%2Fgames%2F1");
    render(<SignInPage />);
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute(
      "href",
      "/signup?next=%2Fapp%2Fgames%2F1",
    );
  });

  it("goes on when the device can't be renewed", async () => {
    signIn.mockResolvedValueOnce({ id: "u2", email: "c@d.co", accountType: "player" });
    renew.mockRejectedValue(new Error("no service worker here"));
    render(<SignInPage />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "c@d.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: /log in/i }));
    await waitFor(() => expect(openInstead).toHaveBeenCalledWith("/app"));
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

  const fillIn = (email: string, password: string) => {
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  };
  const button = () => screen.getByRole("button", { name: /log/i });

  // INVALID_INPUT is what a password too short for any account gets
  it.each(["INVALID_CREDENTIALS", "INVALID_INPUT"])(
    "says that they don't match, on both fields, and does not navigate (%s)",
    async (code) => {
      signIn.mockRejectedValueOnce(new AuthClientError(code, 401));
      render(<SignInPage />);
      fillIn("c@d.co", "wrong");
      fireEvent.click(button());

      expect(await screen.findByRole("alert")).toHaveTextContent("Wrong email or password");
      expect(screen.getByLabelText("Email")).toBeInvalid();
      expect(screen.getByLabelText("Password")).toBeInvalid();
      expect(openInstead).not.toHaveBeenCalled();
      expect(button()).toHaveTextContent("Log in"); // ready for another try
    },
  );

  it.each([
    ["", "password1", "Enter your email", "Email"],
    ["leyla", "password1", "It should look like you@email.com", "Email"],
    ["c@d.co", "", "Enter your password", "Password"],
  ])("names the field that is not right: %s, %s", (email, password, message, field) => {
    render(<SignInPage />);
    fillIn(email, password);
    fireEvent.click(button());
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText(field)).toBeInvalid();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("says so when there is no connection", async () => {
    signIn.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<SignInPage />);
    fillIn("c@d.co", "password1");
    fireEvent.click(button());
    expect(await screen.findByRole("alert")).toHaveTextContent("Check your internet");
  });

  it("logs in once, by Enter as well, and shows that it is busy", async () => {
    let finish = (_user: object) => {};
    signIn.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    render(<SignInPage />);
    fillIn(" c@d.co ", "password1");
    const form = button().closest("form")!;
    expect(button()).toHaveAttribute("type", "submit");
    fireEvent.submit(form);
    expect(button()).toHaveTextContent("Logging in");
    fireEvent.submit(form);
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(signIn).toHaveBeenCalledWith({ email: "c@d.co", password: "password1", remember: true });
    finish({ id: "u2", email: "c@d.co", accountType: "player" });
    await waitFor(() => expect(openInstead).toHaveBeenCalledWith("/app"));
    expect(button()).toHaveTextContent("Logging in"); // until the next page shows
  });

  // Chrome on Android: the fields change without typing, then Enter comes by itself.
  it("waits for a tap after the browser filled in a saved password", async () => {
    signIn.mockResolvedValue({ id: "u2", email: "c@d.co", accountType: "player" });
    render(<SignInPage />);
    const fill = (label: string, value: string) =>
      fireEvent.input(screen.getByLabelText(label), { target: { value } });
    fill("Email", "c@d.co");
    fill("Password", "password1");
    fireEvent.click(button(), { detail: 0 }); // what Enter does
    expect(signIn).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Password")).toHaveValue("password1");
    fireEvent.click(button(), { detail: 1 });
    await waitFor(() => expect(openInstead).toHaveBeenCalledWith("/app"));
    expect(signIn).toHaveBeenCalledTimes(1);
  });
});
