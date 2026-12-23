import { beforeEach, describe, expect, it, vi } from "vitest";
import { listRequestsForOrganizer } from "@/lib/booking/participations";
import { getGameDetail } from "@/lib/booking/reads";
import type { GameDetail } from "@/lib/booking/types";
import GamePage from "./page";

vi.mock("@/lib/auth/guards", () => ({ requirePlayer: vi.fn(async () => ({ id: "o" })) }));
vi.mock("@/lib/booking/reads", () => ({ getGameDetail: vi.fn() }));
vi.mock("@/lib/booking/participations", () => ({ listRequestsForOrganizer: vi.fn() }));
vi.mock("@/components/booking/detail-view", () => ({ DetailView: () => null }));

const names = vi.mocked(listRequestsForOrganizer);
const show = async (over: Partial<GameDetail>) => {
  vi.mocked(getGameDetail).mockResolvedValue({
    status: "open",
    started: false,
    pendingCount: 2,
    ...over,
  } as GameDetail);
  await GamePage({ params: Promise.resolve({ id: "0198f1b2-7c3a-7d4e-8f00-123456789abc" }) });
};

beforeEach(() => {
  names.mockReset();
  names.mockResolvedValue([]);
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
