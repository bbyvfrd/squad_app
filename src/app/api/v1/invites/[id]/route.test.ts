import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/booking/reads", () => ({ getGameInvite: vi.fn() }));

import { BookingError } from "@/lib/booking/errors";
import { getGameInvite } from "@/lib/booking/reads";
import type { GameInvite } from "@/lib/booking/types";
import { GET } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const get = (id: string) =>
  GET(new Request(`http://localhost/api/v1/invites/${id}`), { params: Promise.resolve({ id }) });

beforeEach(() => vi.resetAllMocks());

describe("GET /api/v1/invites/[id]", () => {
  it("gives anyone the invite", async () => {
    const invite = { id: ID, title: "Tuesday Pickup" } as GameInvite;
    vi.mocked(getGameInvite).mockResolvedValue(invite);
    const res = await get(ID);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ invite });
  });

  it("is 404 for an unknown game, and for a malformed id without a read", async () => {
    vi.mocked(getGameInvite).mockRejectedValue(new BookingError("NOT_FOUND"));
    expect((await get(ID)).status).toBe(404);
    vi.mocked(getGameInvite).mockClear();
    expect((await get("nope")).status).toBe(404);
    expect(getGameInvite).not.toHaveBeenCalled();
  });
});
