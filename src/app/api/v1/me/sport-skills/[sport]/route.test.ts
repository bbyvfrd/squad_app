// src/app/api/v1/me/sport-skills/[sport]/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/booking/skills", () => ({ setSportSkill: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { setSportSkill } from "@/lib/booking/skills";
import { PUT } from "./route";

const put = (sport: string, body: unknown) =>
  PUT(
    new Request(`http://localhost/api/v1/me/sport-skills/${sport}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
    {
      params: Promise.resolve({ sport }),
    },
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("PUT /api/v1/me/sport-skills/:sport", () => {
  it("saves the level", async () => {
    vi.mocked(setSportSkill).mockResolvedValue({ sport: "padel", level: "beginner" });
    const res = await put("padel", { level: "beginner" });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ skill: { sport: "padel", level: "beginner" } });
    expect(setSportSkill).toHaveBeenCalledWith("u1", "padel", "beginner");
  });
  it("is 400 for an unknown sport or level", async () => {
    expect((await put("cricket", { level: "beginner" })).status).toBe(400);
    expect((await put("padel", { level: "legend" })).status).toBe(400);
    expect(setSportSkill).not.toHaveBeenCalled();
  });
});
