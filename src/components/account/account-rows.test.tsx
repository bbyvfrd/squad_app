// src/components/account/account-rows.test.tsx
// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { accountClient } from "@/lib/account/client";
import { ApiClientError } from "@/lib/api/client";
import { renew } from "@/lib/notifications/device";
import { DeleteRow } from "./delete-row";
import { EmailRow } from "./email-row";
import { PasswordRow } from "./password-row";

const router = vi.hoisted(() => ({ refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/notifications/device", () => ({ renew: vi.fn(async () => {}) }));
vi.mock("@/lib/account/client", () => ({
  accountClient: {
    changePassword: vi.fn(),
    startEmailChange: vi.fn(),
    finishEmailChange: vi.fn(),
    deleteAccount: vi.fn(),
  },
}));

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
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(renew).mockResolvedValue();
});

const ME = "leyla@example.com";
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const sheet = () => within(screen.getByRole("dialog"));
const send = (name: string) => sheet().getByRole("button", { name });
const tap = (el: HTMLElement) => act(async () => void fireEvent.click(el));
const type = (label: RegExp, value: string) =>
  fireEvent.change(sheet().getByLabelText(label), { target: { value } });
const closed = () => expect(screen.queryByRole("dialog")).toBeNull();
const WRONG = new ApiClientError("WRONG_PASSWORD", 403, "That password is not right.");

describe("the password", () => {
  const open = async () => {
    render(<PasswordRow email={ME} />);
    await tap(button(/^Password/));
  };
  it("changes with the current one", async () => {
    await open();
    type(/^Current password/, "password1");
    type(/^New password/, "short");
    expect(send("Change password")).toBeDisabled();
    type(/^New password/, "password2");
    await tap(send("Change password"));
    expect(accountClient.changePassword).toHaveBeenCalledWith("password1", "password2");
    expect(toast).toHaveBeenCalledWith({ message: "Password changed", variant: "success" });
    expect(renew).toHaveBeenCalledOnce(); // the server dropped every device, this one too
    closed();
  });
  it("says that a new one is too long", async () => {
    await open();
    type(/^Current password/, "password1");
    type(/^New password/, "ə".repeat(37)); // 74 bytes
    expect(sheet().getByText("Choose a shorter password")).toBeInTheDocument();
    expect(send("Change password")).toBeDisabled();
    type(/^New password/, "ə".repeat(36));
    expect(sheet().queryByText("Choose a shorter password")).toBeNull();
    expect(send("Change password")).toBeEnabled();
  });
  it("says what was wrong and keeps the rest, then forgets it all on closing", async () => {
    vi.mocked(accountClient.changePassword).mockRejectedValue(WRONG);
    await open();
    type(/^Current password/, "nope");
    type(/^New password/, "password2");
    await tap(send("Change password"));
    expect(sheet().getByText(WRONG.message)).toBeInTheDocument();
    expect(renew).not.toHaveBeenCalled();
    expect(sheet().getByLabelText(/^New password/)).toHaveValue("password2");
    await tap(send("Close"));
    await tap(button(/^Password/));
    expect(sheet().getByLabelText(/^New password/)).toHaveValue("");
    expect(sheet().queryByText(WRONG.message)).toBeNull();
  });
  it("opens again when it failed after the sheet was closed", async () => {
    let refuse!: (e: unknown) => void;
    vi.mocked(accountClient.changePassword).mockReturnValue(new Promise((_, no) => (refuse = no)));
    await open();
    type(/^Current password/, "nope");
    type(/^New password/, "password2");
    await tap(send("Change password"));
    await tap(send("Close"));
    closed();
    await act(async () => refuse(WRONG));
    expect(sheet().getByText(WRONG.message)).toBeInTheDocument();
  });
  it("shows one password at a time", async () => {
    await open();
    await tap(send("Show new password"));
    expect(sheet().getByLabelText(/^New password/)).toHaveAttribute("type", "text");
    expect(sheet().getByLabelText(/^Current password/)).toHaveAttribute("type", "password");
  });
  it("leads to the reset for someone who forgot it", async () => {
    await open();
    expect(sheet().getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot",
    );
  });
});

describe("the email", () => {
  const toCode = async () => {
    render(<EmailRow email={ME} />);
    await tap(button(/^Email/));
    type(/^New email/, " new@example.com ");
    type(/^Your password/, "password1");
    await tap(send("Send code"));
  };
  it("changes once the new address's code is typed", async () => {
    await toCode();
    expect(accountClient.startEmailChange).toHaveBeenCalledWith("new@example.com", "password1");
    expect(sheet().getByLabelText(/^Six-digit code/)).toHaveFocus();
    type(/^Six-digit code/, "123 45");
    expect(send("Change email")).toBeDisabled();
    type(/^Six-digit code/, "123 456");
    await tap(send("Change email"));
    expect(accountClient.finishEmailChange).toHaveBeenCalledWith("new@example.com", "123456");
    expect(router.refresh).toHaveBeenCalledTimes(1);
    closed();
  });
  it("goes back to correct the address", async () => {
    await toCode();
    await tap(send("No code? Check the address"));
    expect(sheet().getByLabelText(/^New email/)).toHaveValue("new@example.com");
  });
  it("doesn't blame the person when the server failed", async () => {
    vi.mocked(accountClient.startEmailChange).mockRejectedValue(new TypeError("Failed to fetch"));
    await toCode();
    expect(sheet().getByText("Something went wrong")).toBeInTheDocument();
    expect(sheet().getByLabelText(/^New email/)).toBeInTheDocument();
  });
});

describe("deleting the account", () => {
  it("says what goes, asks for the password, and leaves for good", async () => {
    render(<DeleteRow type="player" />);
    await tap(button("Delete account"));
    expect(sheet().getByText("Upcoming games you organize are cancelled.")).toBeInTheDocument();
    expect(send("Delete account")).toBeDisabled();
    type(/^Your password/, "password1");
    await tap(send("Delete account"));
    expect(accountClient.deleteAccount).toHaveBeenCalledWith("password1");
    expect(router.replace).toHaveBeenCalledWith("/welcome");
    expect(router.refresh).toHaveBeenCalled();
  });
  it("stays when the password is wrong", async () => {
    vi.mocked(accountClient.deleteAccount).mockRejectedValue(WRONG);
    render(<DeleteRow type="venue" />);
    await tap(button("Delete account"));
    expect(sheet().getByText("Your venues are taken down.")).toBeInTheDocument();
    type(/^Your password/, "nope");
    await tap(send("Delete account"));
    expect(sheet().getByText(WRONG.message)).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
