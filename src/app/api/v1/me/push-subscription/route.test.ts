import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/notifications/subscriptions", () => ({ saveSubscription: vi.fn() }));

import { assertBrowserMutation } from "@/lib/auth/csrf";
import { AuthError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { saveSubscription } from "@/lib/notifications/subscriptions";
import { PUT } from "./route";

const endpoint = "https://fcm.googleapis.com/fcm/send/abc";
const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
const put = (body: unknown) =>
  PUT(
    new Request("http://localhost/api/v1/me/push-subscription", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("PUT /api/v1/me/push-subscription", () => {
  it("saves it for the caller, whoever the body names", async () => {
    const res = await put({ endpoint, keys, profileId: "u2" });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ push: { saved: true } });
    expect(saveSubscription).toHaveBeenCalledExactlyOnceWith("u1", { endpoint, ...keys });
  });

  it("saves nothing for a strange address, a stranger or another site", async () => {
    expect((await put({ endpoint: "https://10.0.0.1/", keys })).status).toBe(400);
    vi.mocked(assertBrowserMutation).mockImplementationOnce(() => {
      throw new AuthError("CSRF", 403);
    });
    expect((await put({ endpoint, keys })).status).toBe(403);
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await put({ endpoint, keys })).status).toBe(401);
    expect(saveSubscription).not.toHaveBeenCalled();
  });
});
