import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { ChatError } from "@/lib/chat/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/chat/reads", () => ({ readChat: vi.fn() }));
vi.mock("@/lib/chat/writes", () => ({
  sendMessage: vi.fn(),
  markRead: vi.fn(),
  removeMessage: vi.fn(),
}));

import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { readChat } from "@/lib/chat/reads";
import { markRead, removeMessage, sendMessage } from "@/lib/chat/writes";
import { DELETE } from "../../../messages/[id]/route";
import { PUT } from "./read/route";
import { GET, POST } from "./route";

const ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const ctx = (id = ID) => ({ params: Promise.resolve({ id }) });
const request = (method: string, body?: unknown, headers: Record<string, string> = {}, q = "") =>
  new Request(`http://localhost/api/v1/x${q}`, {
    method,
    headers: { "content-type": "application/json", "x-squad-csrf": "1", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const MESSAGE = {
  id: ID,
  seq: 1,
  author: { id: "u1", name: "Leyla", picture: "/avatars/any-1.svg" },
  body: "Hi",
  sentAt: "2026-06-02T12:00:00.000Z",
  removedBy: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe("GET messages", () => {
  const page = { messages: [], cursor: 4, more: false, closed: false };
  it("reads the chat as the signed-in person", async () => {
    vi.mocked(readChat).mockResolvedValue(page);
    const res = await GET(request("GET", undefined, {}, "?since=4"), ctx());
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(page);
    expect(readChat).toHaveBeenCalledWith("u1", ID, { since: 4 });
  });
  it("refuses a bad id, a bad query and someone not in the game", async () => {
    expect((await GET(request("GET"), ctx("nope"))).status).toBe(404);
    expect((await GET(request("GET", undefined, {}, "?since=x"), ctx())).status).toBe(400);
    expect(readChat).not.toHaveBeenCalled();
    vi.mocked(readChat).mockRejectedValue(new ChatError("NOT_IN_GAME"));
    const res = await GET(request("GET"), ctx());
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({
      error: { code: "NOT_IN_GAME", message: "Only confirmed players can use this chat." },
    });
  });
});

describe("POST messages", () => {
  it("answers 201 for a new message and 200 for one already sent", async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce({ message: MESSAGE, existing: false });
    const first = await POST(request("POST", { body: " Hi " }, { "idempotency-key": ID }), ctx());
    expect(first.status).toBe(201);
    await expect(first.json()).resolves.toEqual({ message: MESSAGE });
    expect(sendMessage).toHaveBeenCalledWith("u1", ID, "Hi", ID);
    vi.mocked(sendMessage).mockResolvedValueOnce({ message: MESSAGE, existing: true });
    expect((await POST(request("POST", { body: "Hi" }), ctx())).status).toBe(200);
  });
  it("refuses an empty message and a bad key", async () => {
    expect((await POST(request("POST", { body: " " }), ctx())).status).toBe(400);
    const badKey = request("POST", { body: "Hi" }, { "idempotency-key": "x" });
    expect((await POST(badKey, ctx())).status).toBe(400);
    expect(sendMessage).not.toHaveBeenCalled();
  });
});

it("PUT read answers with how far the chat is read", async () => {
  vi.mocked(markRead).mockResolvedValue(7);
  const res = await PUT(request("PUT", { seq: 7 }), ctx());
  await expect(res.json()).resolves.toEqual({ read: { seq: 7 } });
  expect((await PUT(request("PUT", { seq: -1 }), ctx())).status).toBe(400);
  expect(markRead).toHaveBeenCalledTimes(1);
});

it("DELETE a message answers 204", async () => {
  expect((await DELETE(request("DELETE"), ctx())).status).toBe(204);
  expect(removeMessage).toHaveBeenCalledWith("u1", ID);
  vi.mocked(removeMessage).mockRejectedValue(new ChatError("NOT_FOUND"));
  expect((await DELETE(request("DELETE"), ctx())).status).toBe(404);
});

describe.each([
  ["POST messages", () => POST(request("POST", { body: "Hi" }), ctx())],
  ["PUT read", () => PUT(request("PUT", { seq: 1 }), ctx())],
  ["DELETE message", () => DELETE(request("DELETE"), ctx())],
])("%s", (_, call) => {
  const untouched = () => {
    expect(sendMessage).not.toHaveBeenCalled();
    expect(markRead).not.toHaveBeenCalled();
    expect(removeMessage).not.toHaveBeenCalled();
  };
  it("is 401 without a session", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await call()).status).toBe(401);
    untouched();
  });
  it("is 403 from another site", async () => {
    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    expect((await call()).status).toBe(403);
    untouched();
  });
});
