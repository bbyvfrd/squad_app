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

const signUp = vi.fn();
vi.mock("@/lib/auth/client", () => ({
  AuthClientError: class AuthClientError extends Error {
    constructor(
      public code: string,
      public status: number,
    ) {
      super(code);
    }
  },
  authClient: { signUp: (...a: unknown[]) => signUp(...a) },
}));

import { AuthClientError } from "@/lib/auth/client";
import SignUpPage from "./page";

describe("SignUpPage", () => {
  beforeEach(() => {
    push.mockClear();
    signUp.mockReset();
    window.history.replaceState(null, "", "/signup");
  });

  it("renders the title", () => {
    render(<SignUpPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Create your account");
  });

  it("offers only email: phone, Google and Apple are hidden until they work", () => {
    render(<SignUpPage />);
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /phone|google|apple/i })).not.toBeInTheDocument();
    expect(screen.queryByText("or")).not.toBeInTheDocument();
  });

  it.each([
    ["", "/intent", "/signin"],
    [
      "?next=%2Fapp%2Fgames%2F1",
      "/intent?next=%2Fapp%2Fgames%2F1",
      "/signin?next=%2Fapp%2Fgames%2F1",
    ],
    ["?next=%2F%2Fevil.example%2Fapp", "/intent", "/signin"],
  ])("signs up and goes on to the next step, from %s to %s", async (search, target, signin) => {
    window.history.replaceState(null, "", `/signup${search}`);
    signUp.mockResolvedValueOnce({ id: "u1", email: "a@b.co" });
    render(<SignUpPage />);
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", signin);

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Aysel M" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(target));
    expect(signUp).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "password1",
      fullName: "Aysel M",
      displayName: null,
    });
  });

  it("stops a name at the longest one an account can have", () => {
    render(<SignUpPage />);
    expect(screen.getByLabelText("Full name")).toHaveAttribute("maxlength", "80");
  });

  it("shows an inline error and does not navigate when signUp fails", async () => {
    signUp.mockRejectedValueOnce(new AuthClientError("EMAIL_TAKEN", 409));
    render(<SignUpPage />);

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Aysel M" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/already registered/i);
    expect(screen.getByLabelText("Email")).toBeInvalid();
    expect(push).not.toHaveBeenCalled();
  });

  it.each([
    [" ", "a@b.co", "password1", "Enter your full name", "Full name"],
    ["Aysel M", "a@b", "password1", "Check your email", "Email"],
    ["Aysel M", "a@b.co", "short", "at least 8 characters", "Password"],
    ["Aysel M", "a@b.co", "ə".repeat(37), "Choose a shorter password", "Password"], // 74 bytes
  ])("names the field that is not right: %s, %s, %s", (name, email, password, message, field) => {
    render(<SignUpPage />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: name } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
    fireEvent.submit(screen.getByRole("button", { name: /create account/i }).closest("form")!);
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText(field)).toBeInvalid();
    expect(signUp).not.toHaveBeenCalled();
  });
});
