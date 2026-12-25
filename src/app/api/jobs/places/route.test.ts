import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/places/renew", () => ({ renewSpots: vi.fn() }));

import { renewSpots } from "@/lib/places/renew";
import * as route from "./route";

beforeEach(() => vi.resetAllMocks());

describe("POST /api/jobs/places", () => {
  it("runs the job and says no more than that", async () => {
    const res = await route.POST();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ status: "ok" });
    expect(renewSpots).toHaveBeenCalledExactlyOnceWith();
  });

  it("is a 500 on failure, and neither answers nor logs why", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(renewSpots).mockRejectedValue(new Error("connect postgres://secret"));
    const res = await route.POST();
    expect(res.status).toBe(500);
    expect(await res.text()).not.toMatch(/secret/);
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/secret/);
    warn.mockRestore();
  });

  it("has no GET, so a link or a prefetch never runs it", () => {
    expect(Object.keys(route)).not.toContain("GET");
  });
});
