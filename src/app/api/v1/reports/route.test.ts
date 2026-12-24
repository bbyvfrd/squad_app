import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChatError } from "@/lib/chat/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/chat/reads", () => ({ messageForReport: vi.fn() }));
vi.mock("@/lib/safety/writes", () => ({ reportPlayer: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { messageForReport } from "@/lib/chat/reads";
import { reportPlayer } from "@/lib/safety/writes";
import { POST } from "./route";

const PLAYER = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const MESSAGE = "0198f1b2-7c3a-7d4e-8f00-123456789abd";
const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/v1/reports", {
      method: "POST",
      headers: { "content-type": "application/json", "x-squad-csrf": "1" },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(reportPlayer).mockResolvedValue({ id: "r1" });
});

describe("POST reports", () => {
  const body = { playerId: PLAYER, reason: "spam" };
  it("takes the words of a message from the chat, not from the request", async () => {
    const message = { id: MESSAGE, gameId: "g1", authorId: PLAYER, text: "Buy now" };
    vi.mocked(messageForReport).mockResolvedValue(message);
    const res = await post({ ...body, messageId: MESSAGE, text: "Made up" });
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ report: { id: "r1" } });
    expect(messageForReport).toHaveBeenCalledWith("u1", MESSAGE);
    const input = { ...body, messageId: MESSAGE, details: null };
    expect(reportPlayer).toHaveBeenCalledWith("u1", input, message);
  });
  it("needs no message", async () => {
    expect((await post(body)).status).toBe(201);
    expect(messageForReport).not.toHaveBeenCalled();
    expect(reportPlayer).toHaveBeenCalledWith("u1", { ...body, details: null }, undefined);
  });
  it("refuses a message the reporter can't see, and bad input", async () => {
    vi.mocked(messageForReport).mockRejectedValue(new ChatError("NOT_FOUND"));
    expect((await post({ ...body, messageId: MESSAGE })).status).toBe(404);
    expect((await post({ ...body, reason: "other" })).status).toBe(400);
    expect(reportPlayer).not.toHaveBeenCalled();
  });
});
