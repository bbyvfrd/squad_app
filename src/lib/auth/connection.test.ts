import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const { config, made, request } = vi.hoisted(() => ({
  config: {
    supabaseUrl: "http://supabase.test",
    supabasePublishableKey: "sb_publishable_test",
    supabaseServiceRoleKey: undefined as string | undefined,
  },
  made: vi.fn(), // every client that was made: its key and the address it speaks for
  request: { headers: undefined as Headers | undefined },
}));
vi.mock("@/lib/config", () => ({ config }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    has: () => false,
    getAll: () => [],
    set: () => {},
  }),
  headers: async () => {
    if (!request.headers) throw new Error("`headers` was called outside a request scope");
    return request.headers;
  },
}));

type Options = { global?: { headers?: Record<string, string> } };
const client = vi.hoisted(() => (_url: string, key: string, options: Options) => {
  made({ key, address: options.global?.headers?.["sb-forwarded-for"] });
  const failed = async () => ({ data: null, error: new Error("not in this test") });
  return { auth: { getClaims: failed, verifyOtp: failed } };
});
vi.mock("@supabase/ssr", () => ({ createServerClient: client }));
vi.mock("@supabase/supabase-js", async (original) => ({
  ...(await original<typeof import("@supabase/supabase-js")>()),
  createClient: client,
}));

import { getAuthProvider } from "./index";
import { createSupabaseServerClient } from "./server-client";
import { getCurrentUser } from "./session";
import { updateSession } from "./update-session";
import { checkResetCodeWeb } from "./web-session";

const from = (address?: string) =>
  new Headers(address === undefined ? {} : { "x-forwarded-for": address });

const publishable = { key: "sb_publishable_test", address: undefined };

const clients: Record<string, () => Promise<unknown>> = {
  "signing in and up": () => createSupabaseServerClient(),
  "asking for a reset code, and account changes": () => getAuthProvider(),
  "checking a reset code": () =>
    checkResetCodeWeb({ email: "a@example.com", code: "123456" }).catch(() => {}),
  "reading the session": () => getCurrentUser(),
  "renewing the session": () =>
    updateSession({
      headers: request.headers ?? new Headers(),
      cookies: { has: () => false, getAll: () => [], set: () => {} },
    } as unknown as NextRequest),
};

describe.each(Object.entries(clients))("%s", (_what, connect) => {
  beforeEach(() => {
    made.mockClear();
    config.supabaseServiceRoleKey = "sb_secret_test";
    request.headers = from("203.0.113.7");
  });

  it("tells Supabase whose request it is", async () => {
    await connect();
    expect(made.mock.calls).toEqual([[{ key: "sb_secret_test", address: "203.0.113.7" }]]);
  });

  it("sends one address", async () => {
    request.headers = from("203.0.113.7, 10.0.0.1");
    await connect();
    expect(made).toHaveBeenCalledWith({ key: "sb_secret_test", address: "203.0.113.7" });
  });

  it.each([
    ["there is no secret key", () => (config.supabaseServiceRoleKey = undefined)],
    ["the secret key is of the older kind", () => (config.supabaseServiceRoleKey = "eyJhbGciOi")],
    ["the request has no address", () => (request.headers = from())],
    ["the address is empty", () => (request.headers = from(""))],
    ["there is no request", () => (request.headers = undefined)],
  ])("uses the publishable key when %s", async (_when, change) => {
    change();
    await connect();
    expect(made.mock.calls).toEqual([[publishable]]);
  });
});
