// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, back: vi.fn() }) }));

import { AuthClientError, authClient } from "@/lib/auth/client";
import ForgotPage from "./page";

const forgot = vi.spyOn(authClient, "forgotPassword");
const reset = vi.spyOn(authClient, "resetPassword");

const title = () => screen.getByRole("heading", { level: 1 });
const button = (name: string) => screen.getByRole("button", { name });
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tap = async (name: string) => {
  await act(async () => fireEvent.click(button(name)));
};
const toCode = async () => {
  render(<ForgotPage />);
  type("Email", " leyla@example.com ");
  await tap("Send code");
};
const fillIn = () => {
  type("Digit 1", "123456"); // as a phone fills it in
  type("New password", "new-password");
};

beforeEach(() => {
  vi.useFakeTimers();
  push.mockReset();
  forgot.mockReset().mockResolvedValue();
  reset
    .mockReset()
    .mockResolvedValue({ id: "u1", email: "leyla@example.com", accountType: "player" });
  window.history.replaceState(null, "", "/forgot?next=/app/games/1");
});
afterEach(() => vi.useRealTimers());

describe("ForgotPage", () => {
  it("sends a code, without saying whether there is an account", async () => {
    render(<ForgotPage />);
    expect(title()).toHaveTextContent("Reset your password");
    expect(button("Send code")).toBeDisabled();
    type("Email", " leyla@example.com ");
    await tap("Send code");
    expect(forgot).toHaveBeenCalledWith("leyla@example.com");
    expect(title()).toHaveTextContent("Enter the code");
    expect(title()).toHaveFocus();
    expect(screen.getByText(/^If leyla@example.com has a SQUAD account/)).toBeInTheDocument();
  });

  it("saves the new password and goes where they were going", async () => {
    await toCode();
    expect(button("Save password")).toBeDisabled();
    fillIn();
    await tap("Save password");
    expect(reset).toHaveBeenCalledWith({
      email: "leyla@example.com",
      code: "123456",
      password: "new-password",
    });
    expect(push).toHaveBeenCalledWith("/app/games/1");
  });

  it("says that the code is wrong and keeps what was typed", async () => {
    await toCode();
    fillIn();
    reset.mockRejectedValueOnce(new AuthClientError("INVALID_CODE", 400));
    await tap("Save password");
    expect(screen.getByRole("alert")).toHaveTextContent(/wrong or has expired/);
    expect(screen.getByLabelText("New password")).toHaveValue("new-password");
    expect(push).not.toHaveBeenCalled();
  });

  it("doesn't ask for a code to what is not an email", async () => {
    render(<ForgotPage />);
    type("Email", "leyla");
    await tap("Send code");
    expect(screen.getByRole("alert")).toHaveTextContent("It should look like you@email.com");
    expect(screen.getByLabelText("Email")).toBeInvalid();
    expect(forgot).not.toHaveBeenCalled();
  });

  it("offers another code after a minute, the soonest one can be sent", async () => {
    await toCode();
    expect(screen.getByText("Send a new code in 1:05")).toBeInTheDocument();
    for (let i = 0; i < 65; i++) act(() => vi.advanceTimersByTime(1000));
    await tap("Send a new code");
    expect(forgot).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Send a new code in 1:05")).toBeInTheDocument();
  });

  it("goes back to the address, and stays on it when nothing was sent", async () => {
    await toCode();
    await tap("Back");
    expect(screen.getByLabelText("Email")).toHaveValue("leyla@example.com");
    forgot.mockRejectedValueOnce(new AuthClientError("RATE_LIMITED", 429));
    await tap("Send code");
    expect(title()).toHaveTextContent("Reset your password");
    expect(screen.getByRole("alert")).toHaveTextContent("Too many attempts");
  });
});
