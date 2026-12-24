// src/components/safety/safety.test.tsx
// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/client";
import { safetyClient } from "@/lib/safety/client";
import { BlockedList } from "./blocked-list";
import { PersonSheet } from "./person-sheet";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/safety/client", () => ({
  safetyClient: { report: vi.fn(), block: vi.fn(), unblock: vi.fn() },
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
beforeEach(() => vi.resetAllMocks());

const FARID = {
  id: "0198f1b2-7c3a-7d4e-8f00-00000000000f",
  name: "Farid",
  picture: "/avatars/any-1.svg",
};
const GAME = "0198f1b2-7c3a-7d4e-8f00-00000000000a";
const MESSAGE = "0198f1b2-7c3a-7d4e-8f00-00000000000b";
const button = (name: string) => screen.getByRole("button", { name });
const tap = (name: string) => act(async () => void fireEvent.click(button(name)));
const REFUSED = new ApiClientError("RATE_LIMITED", 429, "Too many attempts. Try again later.");

describe("PersonSheet", () => {
  const onBlocked = vi.fn();
  function Host(props: Partial<React.ComponentProps<typeof PersonSheet>>) {
    const [open, setOpen] = useState(true);
    return (
      <>
        <PersonSheet
          person={FARID}
          open={open}
          onClose={() => setOpen(false)}
          onBlocked={onBlocked}
          {...props}
        />
        <button type="button" onClick={() => setOpen(true)}>
          Open again
        </button>
      </>
    );
  }
  const dialog = () => screen.queryByRole("dialog");

  it("reports a message, once a reason is chosen", async () => {
    render(<Host start="report" about={{ gameId: GAME, messageId: MESSAGE }} />);
    expect(button("Send report")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Rude or threatening"));
    fireEvent.change(screen.getByLabelText(/^Details/), { target: { value: "He swore" } });
    await tap("Send report");
    expect(safetyClient.report).toHaveBeenCalledWith({
      playerId: FARID.id,
      gameId: GAME,
      messageId: MESSAGE,
      reason: "harassment",
      details: "He swore",
    });
    expect(toast).toHaveBeenCalledWith({ message: "Report sent", variant: "success" });
    expect(dialog()).toBeNull();
    expect(onBlocked).not.toHaveBeenCalled();
  });

  it("asks for details about something else", async () => {
    render(<Host />);
    await tap("Report");
    fireEvent.click(screen.getByLabelText("Something else"));
    expect(button("Send report")).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Details/), { target: { value: "It was odd" } });
    expect(button("Send report")).toBeEnabled();
  });

  it("says what blocking does before it blocks", async () => {
    render(<Host />);
    await tap("Block");
    expect(safetyClient.block).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Block Farid?" })).toHaveTextContent(
      "Farid loses any spot or request in your upcoming games.",
    );
    await tap("Block");
    expect(safetyClient.block).toHaveBeenCalledWith(FARID.id);
    expect(onBlocked).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
  });

  it("stays open and says why when it was refused", async () => {
    vi.mocked(safetyClient.block).mockRejectedValue(REFUSED);
    render(<Host start="block" />);
    await tap("Block");
    expect(within(dialog()!).getByText(REFUSED.message)).toBeInTheDocument();
    expect(onBlocked).not.toHaveBeenCalled();
    expect(button("Block")).toBeEnabled();
  });

  it("says so in a toast when the sheet was closed meanwhile", async () => {
    let refuse!: (e: unknown) => void;
    vi.mocked(safetyClient.block).mockReturnValue(new Promise((_, no) => (refuse = no)));
    render(<Host start="block" />);
    await tap("Block");
    await tap("Close");
    await act(async () => refuse(REFUSED));
    expect(toast).toHaveBeenCalledWith({ message: REFUSED.message, variant: "error" });
  });

  it("starts over when it opens again", async () => {
    render(<Host />);
    await tap("Report");
    fireEvent.click(screen.getByLabelText("Spam or advertising"));
    await tap("Close");
    await tap("Open again");
    await tap("Report");
    expect(screen.getByLabelText("Spam or advertising")).not.toBeChecked();
  });
});

describe("BlockedList", () => {
  const people = [
    { ...FARID, blockedAt: "2026-12-24T10:00:00.000Z" },
    {
      id: "a",
      name: "Aydan",
      picture: "/avatars/any-1.svg",
      blockedAt: "2026-12-23T10:00:00.000Z",
    },
  ];
  it("says how to block someone when nobody is", () => {
    render(<BlockedList people={[]} />);
    expect(screen.getByText(/You have not blocked anyone/)).toBeInTheDocument();
  });
  it("unblocks one", async () => {
    render(<BlockedList people={people} />);
    await tap("Unblock Aydan");
    expect(safetyClient.unblock).toHaveBeenCalledWith("a");
    expect(toast).toHaveBeenCalledWith({ message: "Aydan is unblocked", variant: "success" });
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
  it("offers it again when there was no answer", async () => {
    vi.mocked(safetyClient.unblock).mockRejectedValue(new TypeError("Failed to fetch"));
    render(<BlockedList people={people} />);
    await tap("Unblock Farid");
    expect(router.refresh).not.toHaveBeenCalled();
    expect(button("Unblock Farid")).toBeEnabled();
  });
});
