import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/notifications/reminders", () => ({ sendDueReminders: vi.fn() }));

import { sendDueReminders } from "@/lib/notifications/reminders";
import * as route from "./route";

beforeEach(() => vi.resetAllMocks());

describe("POST /api/jobs/reminders", () => {
  it("runs the job and says no more than that", async () => {
    const res = await route.POST();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ status: "ok" });
    expect(sendDueReminders).toHaveBeenCalledExactlyOnceWith();
  });

  it("is a 500 on failure, and neither answers nor logs why", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(sendDueReminders).mockRejectedValue(new Error("connect postgres://secret"));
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
