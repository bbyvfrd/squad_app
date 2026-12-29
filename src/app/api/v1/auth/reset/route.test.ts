import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";

const { deferred } = vi.hoisted(() => ({ deferred: [] as (() => Promise<void>)[] }));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (work: () => Promise<void>) => deferred.push(work),
}));
vi.mock("@/lib/auth", () => ({ getAuthProvider: vi.fn() }));
vi.mock("@/lib/auth/web-session", () => ({
  checkResetCodeWeb: vi.fn(),
  resetPasswordWeb: vi.fn(),
}));
vi.mock("@/lib/auth/account", () => ({ getAccountType: vi.fn() }));
vi.mock("@/lib/auth/limits", () => ({ takeAttempt: vi.fn(), forgetAttempts: vi.fn() }));
vi.mock("@/lib/notifications/subscriptions", () => ({ removeSubscriptions: vi.fn() }));

import { getAuthProvider } from "@/lib/auth";
import { getAccountType } from "@/lib/auth/account";
import { forgetAttempts, takeAttempt } from "@/lib/auth/limits";
import { checkResetCodeWeb, resetPasswordWeb } from "@/lib/auth/web-session";
import { removeSubscriptions } from "@/lib/notifications/subscriptions";
import { POST as FORGOT } from "../forgot/route";
import { POST as CHECK_CODE } from "./code/route";
import { POST as RESET } from "./route";

const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/v1/auth/reset", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost",
      host: "localhost",
      "x-squad-csrf": "1",
      ...headers,
    },
    body: JSON.stringify(body),
  });
const sendPasswordReset = vi.fn();
const EMAIL = "leyla@example.com";

beforeEach(() => {
  vi.resetAllMocks();
  deferred.length = 0;
  vi.mocked(getAuthProvider).mockReturnValue({ sendPasswordReset } as never);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("POST /api/v1/auth/forgot", () => {
  it("answers before it sends, so its time says nothing about the address", async () => {
    const res = await FORGOT(req({ email: EMAIL }));
    expect(res.status).toBe(202);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(takeAttempt).toHaveBeenCalledWith("resetEmail", EMAIL);
    expect(sendPasswordReset).not.toHaveBeenCalled();
    await deferred[0]();
    expect(sendPasswordReset).toHaveBeenCalledWith(EMAIL);
  });
  it("logs a failed send by its code alone", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    sendPasswordReset.mockRejectedValue(new Error(`no mail for ${EMAIL}`));
    await FORGOT(req({ email: EMAIL }));
    await deferred[0]();
    expect(JSON.stringify(warn.mock.calls)).toContain("RESET_EMAIL_UNEXPECTED");
    expect(JSON.stringify(warn.mock.calls)).not.toContain(EMAIL);
  });
  it("sends nothing after too many, without the CSRF header, or for no address", async () => {
    vi.mocked(takeAttempt).mockRejectedValueOnce(new AuthError("RATE_LIMITED", 429));
    expect((await FORGOT(req({ email: EMAIL }))).status).toBe(429);
    expect((await FORGOT(req({ email: EMAIL }, { "x-squad-csrf": "" }))).status).toBe(403);
    expect((await FORGOT(req({ email: "leyla" }))).status).toBe(400);
    expect(deferred).toEqual([]);
  });
});

describe("POST /api/v1/auth/reset/code", () => {
  const VALID = { email: EMAIL, code: "123456" };

  it("says only that the code is right", async () => {
    const res = await CHECK_CODE(req(VALID));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(checkResetCodeWeb).toHaveBeenCalledWith(VALID);
    expect(forgetAttempts).toHaveBeenCalledWith("resetCode", EMAIL);
  });
  it("counts the guess before it checks the code, and keeps the count of a wrong one", async () => {
    vi.mocked(checkResetCodeWeb).mockRejectedValue(new AuthError("INVALID_CODE", 400));
    const res = await CHECK_CODE(req(VALID));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "INVALID_CODE" } });
    expect(vi.mocked(takeAttempt).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(checkResetCodeWeb).mock.invocationCallOrder[0],
    );
    expect(forgetAttempts).not.toHaveBeenCalled();
  });
  it("checks no code after too many guesses", async () => {
    vi.mocked(takeAttempt).mockRejectedValue(new AuthError("RATE_LIMITED", 429));
    expect((await CHECK_CODE(req(VALID))).status).toBe(429);
    expect(checkResetCodeWeb).not.toHaveBeenCalled();
  });
  it.each([
    { ...VALID, code: "12345" },
    { ...VALID, code: "12345a" },
    { ...VALID, email: "" },
    null,
  ])("refuses %j", async (body) => {
    expect((await CHECK_CODE(req(body))).status).toBe(400);
    expect(takeAttempt).not.toHaveBeenCalled();
  });
  it("refuses a request from another site", async () => {
    expect((await CHECK_CODE(req(VALID, { "x-squad-csrf": "" }))).status).toBe(403);
    expect(checkResetCodeWeb).not.toHaveBeenCalled();
  });
});

describe("POST /api/v1/auth/reset", () => {
  it("signs in and answers with the account, never a token", async () => {
    vi.mocked(resetPasswordWeb).mockResolvedValue({ id: "u1", email: EMAIL });
    vi.mocked(getAccountType).mockResolvedValue("player");
    const res = await RESET(req({ password: "new-password" }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      user: { id: "u1", email: EMAIL, accountType: "player" },
    });
    expect(resetPasswordWeb).toHaveBeenCalledWith("new-password");
    expect(removeSubscriptions).toHaveBeenCalledWith("u1"); // of the devices it signed out
  });
  it("says when the code was too long ago", async () => {
    vi.mocked(resetPasswordWeb).mockRejectedValue(new AuthError("RESET_EXPIRED", 400));
    const res = await RESET(req({ password: "new-password" }));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "RESET_EXPIRED" } });
    expect(removeSubscriptions).not.toHaveBeenCalled();
  });
  it.each([{ password: "short" }, { password: "x".repeat(73) }, null])(
    "refuses %j",
    async (body) => {
      expect((await RESET(req(body))).status).toBe(400);
      expect(resetPasswordWeb).not.toHaveBeenCalled();
    },
  );
  it("refuses a request from another site", async () => {
    const res = await RESET(req({ password: "new-password" }, { "x-squad-csrf": "" }));
    expect(res.status).toBe(403);
    expect(resetPasswordWeb).not.toHaveBeenCalled();
  });
});
