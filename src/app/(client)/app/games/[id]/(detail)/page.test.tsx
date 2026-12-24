import { isValidElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listRequestsForOrganizer } from "@/lib/booking/participations";
import { getGameDetail } from "@/lib/booking/reads";
import type { GameDetail } from "@/lib/booking/types";
import { countUnread } from "@/lib/chat/reads";
import GamePage from "./page";

vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "o" })) }));
vi.mock("@/lib/booking/reads", () => ({ getGameDetail: vi.fn() }));
vi.mock("@/lib/booking/participations", () => ({ listRequestsForOrganizer: vi.fn() }));
vi.mock("@/lib/chat/reads", () => ({ countUnread: vi.fn(async () => 4) }));
vi.mock("@/components/booking/detail-view", () => ({ DetailView: () => null }));

const names = vi.mocked(listRequestsForOrganizer);
const show = async (over: Partial<GameDetail>) => {
  vi.mocked(getGameDetail).mockResolvedValue({
    status: "open",
    started: false,
    pendingCount: 2,
    viewer: { role: "organizer", status: "approved" },
    ...over,
  } as GameDetail);
  return GamePage({ params: Promise.resolve({ id: "0198f1b2-7c3a-7d4e-8f00-123456789abc" }) });
};

beforeEach(() => {
  names.mockReset();
  names.mockResolvedValue([]);
  vi.mocked(countUnread).mockClear();
});

describe("GamePage pending names", () => {
  it("reads them while requests are open", async () => {
    await show({});
    expect(names).toHaveBeenCalledTimes(1);
  });
  it.each([
    ["cancelled", { status: "cancelled" as const }],
    ["started", { started: true }],
  ])("does not read them once the game is %s", async (_, over) => {
    await show(over);
    expect(names).not.toHaveBeenCalled();
  });
});

it("counts unread messages only for someone in the chat", async () => {
  const unread = async (status: GameDetail["viewer"]["status"]) => {
    const viewer = { role: "player", status } as GameDetail["viewer"];
    const view = await show({ viewer, pendingCount: null });
    return isValidElement<{ unread: number }>(view) && view.props.unread;
  };
  expect(await unread("approved")).toBe(4);
  vi.mocked(countUnread).mockClear();
  expect(await unread("requested")).toBe(0);
  expect(countUnread).not.toHaveBeenCalled();
});
