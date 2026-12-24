import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/notifications/subscriptions", () => ({ ensurePublicKey: vi.fn() }));

import { AuthError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { ensurePublicKey } from "@/lib/notifications/subscriptions";
import { PUT } from "./route";

const put = (headers: Record<string, string>) =>
  PUT(new Request("https://squad.test/api/v1/me/push-key", { method: "PUT", headers }));
const browser = { host: "squad.test", origin: "https://squad.test", "x-squad-csrf": "1" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(ensurePublicKey).mockResolvedValue("the-public-key");
});

describe("PUT /api/v1/me/push-key", () => {
  it("gives a signed-in browser the public key, made for this address", async () => {
    const res = await put(browser);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ push: { publicKey: "the-public-key" } });
    expect(ensurePublicKey).toHaveBeenCalledExactlyOnceWith("https://squad.test");
  });

  it("makes nothing for a stranger or another site", async () => {
    expect((await put({ ...browser, origin: "https://evil.test" })).status).toBe(403);
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await put(browser)).status).toBe(401);
    expect(ensurePublicKey).not.toHaveBeenCalled();
  });
});
