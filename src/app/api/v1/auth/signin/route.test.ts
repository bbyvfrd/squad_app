import { describe, it, expect, vi, beforeEach } from "vitest";
import { AuthError } from "@/lib/auth/errors";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/web-session", () => ({ signInWeb: vi.fn() }));
vi.mock("@/lib/auth/account", () => ({ getAccountType: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/auth/limits", () => ({ takeAttempt: vi.fn(), forgetAttempts: vi.fn() }));

import { getAccountType } from "@/lib/auth/account";
import { forgetAttempts, takeAttempt } from "@/lib/auth/limits";
import { signInWeb } from "@/lib/auth/web-session";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { POST } from "./route";

function req(body: unknown): Request {
  return new Request("http://localhost/api/v1/auth/signin", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-squad-csrf": "1",
      "x-forwarded-for": "203.0.113.7",
    },
    body: JSON.stringify(body),
  });
}

const VALID = { email: "a@example.com", password: "password1", remember: true };

describe("POST /api/v1/auth/signin", () => {
  beforeEach(() => vi.resetAllMocks());

  it("returns 200 and the user with their account type and passes remember through", async () => {
    vi.mocked(signInWeb).mockResolvedValue({ id: "u1", email: "a@example.com" });
    vi.mocked(getAccountType).mockResolvedValue("venue");
    const res = await POST(req(VALID));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      user: { id: "u1", email: "a@example.com", accountType: "venue" },
    });
    expect(getAccountType).toHaveBeenCalledWith("u1");
    expect(signInWeb).toHaveBeenCalledWith({
      email: "a@example.com",
      password: "password1",
      remember: true,
    });
  });

  it("never includes a token in the response body", async () => {
    vi.mocked(signInWeb).mockResolvedValue({ id: "u1", email: "a@example.com" });
    const res = await POST(req(VALID));
    const body = await res.json();
    expect(body).not.toHaveProperty("token");
    expect(JSON.stringify(body)).not.toContain("token");
  });

  it("rejects with 403 and no Set-Cookie when the CSRF gate throws", async () => {
    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    const res = await POST(req(VALID));
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({
      error: { code: "CSRF", message: "Request blocked." },
    });
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(signInWeb).not.toHaveBeenCalled();
  });

  it("maps invalid credentials (the undefined-code token-endpoint case) to 401", async () => {
    // errors.ts maps a 400 token-endpoint AuthApiError with code===undefined to
    // INVALID_CREDENTIALS(401); the handler just relays whatever AuthError it gets.
    vi.mocked(signInWeb).mockRejectedValue(new AuthError("INVALID_CREDENTIALS", 401));
    const res = await POST(req(VALID));
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({
      error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." },
    });
  });

  it("counts each try, for the account here and everywhere, until the password is right", async () => {
    vi.mocked(signInWeb).mockRejectedValueOnce(new AuthError("INVALID_CREDENTIALS", 401));
    await POST(req(VALID));
    expect(vi.mocked(takeAttempt).mock.calls).toEqual([
      ["signIn", "a@example.com 203.0.113.7"],
      ["signInAnywhere", "a@example.com"],
    ]);
    expect(forgetAttempts).not.toHaveBeenCalled();
    vi.mocked(signInWeb).mockResolvedValue({ id: "u1", email: "a@example.com" });
    await POST(req(VALID));
    expect(forgetAttempts).toHaveBeenCalledWith("signIn", "a@example.com 203.0.113.7");
  });

  it.each(["signIn", "signInAnywhere"])("tries no password after too many (%s)", async (limit) => {
    vi.mocked(takeAttempt).mockImplementation(async (kind) => {
      if (kind === limit) throw new AuthError("RATE_LIMITED", 429);
    });
    const res = await POST(req(VALID));
    expect(res.status).toBe(429);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "RATE_LIMITED" } });
    expect(signInWeb).not.toHaveBeenCalled();
  });

  it("returns 400 INVALID_INPUT on a malformed body", async () => {
    const res = await POST(req({ email: "x", password: "" }));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "INVALID_INPUT" } });
    expect(signInWeb).not.toHaveBeenCalled();
  });

  it("maps an unexpected failure to 500 UNEXPECTED", async () => {
    vi.mocked(signInWeb).mockRejectedValue(new Error("boom"));
    const res = await POST(req(VALID));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "UNEXPECTED" } });
  });
});
