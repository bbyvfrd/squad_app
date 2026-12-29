// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }));

const renew = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/notifications/device", () => ({ renew }));

import { AuthClientError, authClient } from "@/lib/auth/client";
import { newPage } from "@/components/auth/use-leave";
import ForgotPage from "./page";

const openInstead = vi.spyOn(newPage, "openInstead");

const forgot = vi.spyOn(authClient, "forgotPassword");
const check = vi.spyOn(authClient, "checkResetCode");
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
const enterCode = async () => {
  type("Digit 1", "123456"); // as a phone fills it in
  await tap("Continue");
};

beforeEach(() => {
  vi.useFakeTimers();
  openInstead.mockReset().mockImplementation(() => {});
  forgot.mockReset().mockResolvedValue();
  check.mockReset().mockResolvedValue();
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

  it("checks the code before it asks for the new password", async () => {
    await toCode();
    expect(screen.queryByLabelText("New password")).toBeNull();
    expect(button("Continue")).toBeDisabled();
    await enterCode();
    expect(check).toHaveBeenCalledWith({ email: "leyla@example.com", code: "123456" });
    expect(title()).toHaveTextContent("Choose a new password");
    expect(title()).toHaveFocus();
    expect(screen.queryByLabelText("Digit 1")).toBeNull();
  });

  it("saves the new password and goes where they were going", async () => {
    await toCode();
    await enterCode();
    expect(button("Save password")).toBeDisabled();
    type("New password", "new-password");
    await tap("Save password");
    expect(reset).toHaveBeenCalledWith("new-password");
    expect(renew).toHaveBeenCalledOnce(); // the server dropped every device, this one too
    expect(openInstead).toHaveBeenCalledWith("/app/games/1");
  });

  it("says that the code is wrong and stays there", async () => {
    await toCode();
    check.mockRejectedValueOnce(new AuthClientError("INVALID_CODE", 400));
    await enterCode();
    expect(screen.getByRole("alert")).toHaveTextContent(/wrong or has expired/);
    expect(title()).toHaveTextContent("Enter the code");
    await enterCode();
    expect(title()).toHaveTextContent("Choose a new password");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lets a refused password be changed right there", async () => {
    await toCode();
    await enterCode();
    type("New password", "password");
    reset.mockRejectedValueOnce(new AuthClientError("WEAK_PASSWORD", 422));
    await tap("Save password");
    expect(screen.getByRole("alert")).toHaveTextContent(/too easy to guess/);
    expect(screen.getByLabelText("New password")).toBeInvalid();
    expect(openInstead).not.toHaveBeenCalled();
  });

  it("says that a password is too long without sending it", async () => {
    await toCode();
    await enterCode();
    type("New password", "ə".repeat(37)); // 74 bytes
    await tap("Save password");
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a shorter password");
    expect(reset).not.toHaveBeenCalled();
  });

  it("starts again when the code was too long ago", async () => {
    await toCode();
    await enterCode();
    type("New password", "new-password");
    reset.mockRejectedValueOnce(new AuthClientError("RESET_EXPIRED", 400));
    await tap("Save password");
    expect(title()).toHaveTextContent("Reset your password");
    expect(screen.getByRole("alert")).toHaveTextContent("That took too long");
    expect(screen.getByLabelText("Email")).toHaveValue("leyla@example.com");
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
