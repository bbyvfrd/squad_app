// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import type { GameSummary } from "@/lib/booking/types";
import { ShareButton } from "./share-game";

vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));

const game = {
  id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
  sport: "football",
  title: "Tuesday Pickup",
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: "School yard",
  venue: null,
  city: null,
} as GameSummary;
const TEXT = "Tuesday Pickup · Football\nTue 2 Jun · 19:30\nSchool yard\nRequest a spot on SQUAD:";
const URL = `${window.location.origin}/g/${game.id}`;

const share = vi.fn();
const writeText = vi.fn();
const device = (over: object) => vi.stubGlobal("navigator", { clipboard: { writeText }, ...over });
const tap = () => {
  render(<ShareButton game={game} now="2026-05-01T08:00:00.000Z" />);
  fireEvent.click(screen.getByRole("button", { name: "Share game" }));
};

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("sharing a game", () => {
  it("opens the phone's share sheet with the message and the link", async () => {
    device({ share });
    tap();
    await waitFor(() => expect(share).toHaveBeenCalledExactlyOnceWith({ text: TEXT, url: URL }));
    expect(writeText).not.toHaveBeenCalled();
  });

  it("does nothing more when the sheet is closed", async () => {
    device({ share });
    share.mockRejectedValue(new DOMException("closed", "AbortError"));
    tap();
    await waitFor(() => expect(share).toHaveBeenCalled());
    await Promise.resolve();
    expect(writeText).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  it.each([
    ["there is no share sheet", {}],
    [
      "sharing is refused",
      { share: () => Promise.reject(new DOMException("no", "NotAllowedError")) },
    ],
  ])("copies the message and the link when %s", async (_, over) => {
    device(over);
    tap();
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${TEXT}\n${URL}`));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "success" })),
    );
  });

  it("says so when it can't copy either", async () => {
    device({});
    writeText.mockRejectedValue(new Error("denied"));
    tap();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "error" })),
    );
  });
});
