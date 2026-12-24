import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/notifications/reads", () => ({ listNotifications: vi.fn(), countUnread: vi.fn() }));
vi.mock("@/lib/notifications/notify", () => ({ markSeen: vi.fn() }));

import { assertBrowserMutation } from "@/lib/auth/csrf";
import { AuthError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { markSeen } from "@/lib/notifications/notify";
import { countUnread, listNotifications } from "@/lib/notifications/reads";
import { GET, PATCH } from "./route";

const URL_ = "http://localhost/api/v1/me/notifications";
const patch = (body: unknown) =>
  PATCH(new Request(URL_, { method: "PATCH", body: JSON.stringify(body) }));
const id = "0197a000-0000-7000-8000-000000000001";

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(countUnread).mockResolvedValue(new Map([["u1", 2]]));
});

describe("GET /api/v1/me/notifications", () => {
  it("is 401 when signed out, and reads nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await GET(new Request(URL_))).status).toBe(401);
    expect(listNotifications).not.toHaveBeenCalled();
  });

  it("gives the caller's own list and count, and changes nothing", async () => {
    vi.mocked(listNotifications).mockResolvedValue([]);
    const res = await GET(new Request(`${URL_}?id=u2`));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [], unread: 2 });
    expect(listNotifications).toHaveBeenCalledExactlyOnceWith("u1");
    expect(markSeen).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/v1/me/notifications", () => {
  it("marks the caller's own as seen and answers with what is left", async () => {
    const res = await patch({ id });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ notifications: { unread: 2 } });
    expect(markSeen).toHaveBeenCalledExactlyOnceWith("u1", { id });
  });

  it("is 400 for anything else, and 403 without the CSRF gate", async () => {
    expect((await patch({ all: true })).status).toBe(400);
    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    expect((await patch({ id })).status).toBe(403);
    expect(markSeen).not.toHaveBeenCalled();
  });
});
