import { describe, it, expect, vi, beforeEach } from "vitest";

// `import "server-only"` (the build-time guard at the top of web-session.ts) throws
// when loaded outside React's `react-server` export condition, which the vitest node
// env does not set. Stub it to a no-op so the module under test imports; the real
// guard stays in the source and still blocks client bundles.
vi.mock("server-only", () => ({}));

// Fake cookie-bound supabase client whose auth methods are spies, plus a
// controllable Next cookie store. These are wrapped in `vi.hoisted` so the spies
// exist before the hoisted `vi.mock` factories below reference them (a bare
// top-level const would be read "before initialization" by the hoisted mock).
const { auth, createSupabaseServerClient, setCookie, deleteCookie, cookieState } = vi.hoisted(
  () => {
    const auth = {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      verifyOtp: vi.fn(),
      updateUser: vi.fn(),
      refreshSession: vi.fn(),
      getClaims: vi.fn(),
      setSession: vi.fn(),
    };
    const createSupabaseServerClient = vi.fn(async () => ({ auth }));
    // getAll() returns whatever `cookieState.jar` holds; delete() records names.
    const cookieState = { jar: [] as { name: string; value: string }[] };
    const deleteCookie = vi.fn((name: string) => deleteFromJar(name));
    const setCookie = vi.fn((name: string, value: string, options?: { maxAge?: number }) => {
      deleteFromJar(name);
      if (options?.maxAge !== 0) cookieState.jar.push({ name, value });
    });
    const deleteFromJar = (name: string) => {
      cookieState.jar = cookieState.jar.filter((c) => c.name !== name);
    };
    return { auth, createSupabaseServerClient, setCookie, deleteCookie, cookieState };
  },
);

vi.mock("./server-client", () => ({ createSupabaseServerClient }));
vi.mock("./supabase", () => ({ createServerSideClient: () => ({ auth }) }));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => cookieState.jar.find((c) => c.name === name),
    has: (name: string) => cookieState.jar.some((c) => c.name === name),
    getAll: () => cookieState.jar,
    delete: deleteCookie,
    set: setCookie,
  })),
}));

import { AuthApiError, AuthWeakPasswordError } from "@supabase/supabase-js";
import {
  checkResetCodeWeb,
  resetPasswordWeb,
  signInWeb,
  signOutWeb,
  signUpWeb,
} from "./web-session";
import { AuthError } from "./errors";

// A REAL supabase-js AuthApiError so mapSupabaseError's instanceof guard
// (isAuthApiError) recognizes it — a hand-rolled Error would fall through to
// UNEXPECTED(500) and these translation assertions would silently pass for the
// wrong reason. Verified signature: new AuthApiError(message, status, code).
function authApiError(opts: { status: number; code?: string }) {
  return new AuthApiError("vendor boom", opts.status, opts.code);
}

describe("web-session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createSupabaseServerClient.mockResolvedValue({ auth });
    cookieState.jar = [];
  });

  describe("signUpWeb", () => {
    it("signs up with metadata and returns our AuthUser (no token)", async () => {
      auth.signUp.mockResolvedValue({
        data: { user: { id: "u1", email: "a@example.com" }, session: { access_token: "tok" } },
        error: null,
      });

      const result = await signUpWeb({
        email: "a@example.com",
        password: "longenough",
        fullName: "Ada Lovelace",
        displayName: null,
      });

      expect(result).toEqual({ id: "u1", email: "a@example.com" });
      expect(result).not.toHaveProperty("token");
      expect(auth.signUp).toHaveBeenCalledWith({
        email: "a@example.com",
        password: "longenough",
        options: { data: { full_name: "Ada Lovelace", display_name: null } },
      });
    });

    it("translates a vendor email_exists error into AuthError(EMAIL_TAKEN, 409)", async () => {
      auth.signUp.mockResolvedValue({
        data: { user: null, session: null },
        error: authApiError({ status: 422, code: "email_exists" }),
      });

      await expect(
        signUpWeb({ email: "a@example.com", password: "longenough", fullName: "Ada" }),
      ).rejects.toMatchObject({ code: "EMAIL_TAKEN", status: 409 });
    });

    it("throws AuthError when no user comes back despite no error", async () => {
      auth.signUp.mockResolvedValue({ data: { user: null, session: null }, error: null });
      await expect(
        signUpWeb({ email: "a@example.com", password: "longenough", fullName: "Ada" }),
      ).rejects.toBeInstanceOf(AuthError);
    });
  });

  describe("a forgotten password", () => {
    const session = {
      access_token: "access",
      refresh_token: "renewed",
      user: { id: "u1", email: "a@example.com" },
    };
    const began = (method: string, secondsAgo: number) =>
      auth.getClaims.mockResolvedValue({
        data: { claims: { amr: [{ method, timestamp: Date.now() / 1000 - secondsAgo }] } },
        error: null,
      });
    const resetCookie = () => cookieState.jar.find((c) => c.name === "squad-reset")?.value;
    beforeEach(() => {
      auth.verifyOtp.mockResolvedValue({
        data: { user: session.user, session: { ...session, refresh_token: "first" } },
        error: null,
      });
      auth.refreshSession.mockResolvedValue({ data: { session }, error: null });
      auth.updateUser.mockResolvedValue({ data: {}, error: null });
      auth.signOut.mockResolvedValue({ error: null });
      auth.setSession.mockResolvedValue({ data: {}, error: null });
      began("otp", 60);
      cookieState.jar = [{ name: "squad-reset", value: "first" }];
    });

    it("keeps the right code in a cookie that scripts can't read, and signs nobody in", async () => {
      cookieState.jar = [];
      await checkResetCodeWeb({ email: "a@example.com", code: "123456" });
      expect(auth.verifyOtp).toHaveBeenCalledWith({
        email: "a@example.com",
        token: "123456",
        type: "recovery",
      });
      expect(setCookie).toHaveBeenCalledWith(
        "squad-reset",
        "first",
        expect.objectContaining({ httpOnly: true, path: "/api/v1/auth/reset", maxAge: 900 }),
      );
      expect(createSupabaseServerClient).not.toHaveBeenCalled();
    });

    // A second tap sends a code that is used up. It must not end the session of the first.
    it("changes nothing with a wrong code, not even who is signed in", async () => {
      cookieState.jar = [{ name: "sb-ref-auth-token", value: "someone" }];
      auth.verifyOtp.mockResolvedValue({
        data: { user: null, session: null },
        error: authApiError({ status: 403, code: "otp_expired" }),
      });
      await expect(
        checkResetCodeWeb({ email: "a@example.com", code: "123456" }),
      ).rejects.toMatchObject({ code: "INVALID_CODE" });
      expect(cookieState.jar).toEqual([{ name: "sb-ref-auth-token", value: "someone" }]);
    });

    it("saves the password, signs in and drops the cookie", async () => {
      await expect(resetPasswordWeb("new-password")).resolves.toEqual({
        id: "u1",
        email: "a@example.com",
      });
      expect(auth.refreshSession).toHaveBeenCalledWith({ refresh_token: "first" });
      expect(auth.updateUser).toHaveBeenCalledWith({ password: "new-password" });
      expect(auth.setSession).toHaveBeenCalledWith(session);
      expect(auth.signOut).not.toHaveBeenCalled();
      expect(resetCookie()).toBeUndefined();
    });

    it("takes the same password again, and still ends the other sessions", async () => {
      auth.updateUser.mockResolvedValue({
        data: {},
        error: authApiError({ status: 422, code: "same_password" }),
      });
      await expect(resetPasswordWeb("new-password")).resolves.toMatchObject({ id: "u1" });
      expect(auth.signOut).toHaveBeenCalledWith({ scope: "others" });
    });

    it("lets a refused password be tried again, and signs nobody in", async () => {
      auth.updateUser.mockResolvedValue({
        data: {},
        error: new AuthWeakPasswordError("vendor boom", 422, ["length"]),
      });
      await expect(resetPasswordWeb("password")).rejects.toMatchObject({ code: "WEAK_PASSWORD" });
      expect(auth.setSession).not.toHaveBeenCalled();
      expect(resetCookie()).toBe("renewed");
    });

    it("needs a code first", async () => {
      cookieState.jar = [];
      await expect(resetPasswordWeb("new-password")).rejects.toMatchObject({
        code: "RESET_EXPIRED",
        status: 400,
      });
      cookieState.jar = [{ name: "squad-reset", value: "made-up" }];
      auth.refreshSession.mockResolvedValue({
        data: { session: null },
        error: authApiError({ status: 400, code: "refresh_token_not_found" }),
      });
      await expect(resetPasswordWeb("new-password")).rejects.toMatchObject({
        code: "RESET_EXPIRED",
      });
      expect(auth.updateUser).not.toHaveBeenCalled();
    });

    it("refuses a code from too long ago, and a session that a password began", async () => {
      for (const [method, secondsAgo] of [
        ["otp", 901],
        ["password", 1],
      ] as const) {
        began(method, secondsAgo);
        await expect(resetPasswordWeb("new-password")).rejects.toMatchObject({
          code: "RESET_EXPIRED",
        });
      }
      expect(auth.updateUser).not.toHaveBeenCalled();
    });

    it("doesn't call it expired when Supabase is down", async () => {
      auth.refreshSession.mockResolvedValue({ data: { session: null }, error: new Error("down") });
      await expect(resetPasswordWeb("new-password")).rejects.toMatchObject({ status: 500 });
      expect(resetCookie()).toBe("first");
    });
  });

  describe("signInWeb", () => {
    it("signs in and returns our AuthUser (no token)", async () => {
      auth.signInWithPassword.mockResolvedValue({
        data: { user: { id: "u1", email: "a@example.com" }, session: { access_token: "tok" } },
        error: null,
      });

      const result = await signInWeb({ email: "a@example.com", password: "longenough" });

      expect(result).toEqual({ id: "u1", email: "a@example.com" });
      expect(result).not.toHaveProperty("token");
      expect(auth.signInWithPassword).toHaveBeenCalledWith({
        email: "a@example.com",
        password: "longenough",
      });
    });

    it("threads remember=true into the cookie-bound client (persistent cookie)", async () => {
      auth.signInWithPassword.mockResolvedValue({
        data: { user: { id: "u1", email: "a@example.com" }, session: { access_token: "tok" } },
        error: null,
      });

      await signInWeb({ email: "a@example.com", password: "longenough", remember: true });
      expect(createSupabaseServerClient).toHaveBeenCalledWith(true);
    });

    it("threads remember=false into the cookie-bound client (session cookie)", async () => {
      auth.signInWithPassword.mockResolvedValue({
        data: { user: { id: "u1", email: "a@example.com" }, session: { access_token: "tok" } },
        error: null,
      });

      await signInWeb({ email: "a@example.com", password: "longenough", remember: false });
      expect(createSupabaseServerClient).toHaveBeenCalledWith(false);
    });

    it("notes that the session ends with the browser, until a sign-in says otherwise", async () => {
      auth.signInWithPassword.mockResolvedValue({
        data: { user: { id: "u1", email: "a@example.com" }, session: { access_token: "tok" } },
        error: null,
      });
      const noted = () => cookieState.jar.some((c) => c.name === "squad-session-only");
      const input = { email: "a@example.com", password: "longenough" };

      await signInWeb({ ...input, remember: false });
      expect(noted()).toBe(true);
      const [, , options] = setCookie.mock.calls[0]!;
      expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
      expect(options).not.toHaveProperty("maxAge");
      await signInWeb({ ...input, remember: true });
      expect(noted()).toBe(false);
    });

    it("clears stale sb-* cookie chunks before writing (anti session-fixation, §3)", async () => {
      auth.signInWithPassword.mockResolvedValue({
        data: { user: { id: "u1", email: "a@example.com" }, session: { access_token: "tok" } },
        error: null,
      });
      cookieState.jar = [
        { name: "sb-access-token", value: "stale1" },
        { name: "sb-refresh-token", value: "stale2" },
        { name: "other", value: "keep" },
      ];

      await signInWeb({ email: "a@example.com", password: "longenough" });

      // Both sb-* chunks deleted; the unrelated cookie is left untouched.
      expect(deleteCookie).toHaveBeenCalledWith("sb-access-token");
      expect(deleteCookie).toHaveBeenCalledWith("sb-refresh-token");
      expect(deleteCookie).not.toHaveBeenCalledWith("other");
    });

    it("translates the token-endpoint 400/undefined-code bug into INVALID_CREDENTIALS (401)", async () => {
      auth.signInWithPassword.mockResolvedValue({
        data: { user: null, session: null },
        error: authApiError({ status: 400, code: undefined }),
      });

      await expect(
        signInWeb({ email: "a@example.com", password: "wrongpass" }),
      ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS", status: 401 });
    });
  });

  describe("signOutWeb", () => {
    it("signs out single-device (scope local) and resolves", async () => {
      auth.signOut.mockResolvedValue({ error: null });
      await expect(signOutWeb()).resolves.toBeUndefined();
      expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    });

    it("translates a vendor signOut error into an AuthError", async () => {
      auth.signOut.mockResolvedValue({ error: authApiError({ status: 500, code: "unexpected" }) });
      await expect(signOutWeb()).rejects.toBeInstanceOf(AuthError);
    });
  });
});
