import { renderToReadableStream } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// redirect() throws in Next to halt rendering; the mock does the same. Any use of the
// database fails: whoever is sent away must be sent away before a single read.
const { redirect, getCurrentUser, ensureClientProfile, touchDb } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  getCurrentUser: vi.fn(),
  ensureClientProfile: vi.fn(),
  touchDb: vi.fn(() => {
    throw new Error("read the database");
  }),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", async (original) => ({ ...(await original()), redirect }));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser }));
vi.mock("@/lib/auth/bootstrap", () => ({ ensureClientProfile }));
vi.mock("@/lib/db/client", () => ({ db: new Proxy({}, { get: touchDb }) }));

import { AuthError } from "@/lib/auth/errors";
import { requirePlayer } from "@/lib/auth/guards";
import AppGuardLayout from "./layout";

const player = { id: "u_web", email: "w@example.com" };

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue(player);
  ensureClientProfile.mockResolvedValue(undefined);
});

describe("requirePlayer", () => {
  it("resolves the session via the cookie path (no Request argument)", async () => {
    await requirePlayer();
    expect(getCurrentUser).toHaveBeenCalledWith(); // no arg → cookie transport
  });

  it("creates the client-surface marker before it answers with the user", async () => {
    let created = false;
    ensureClientProfile.mockImplementation(async () => {
      await new Promise((done) => setTimeout(done, 5));
      created = true;
    });
    await expect(requirePlayer()).resolves.toEqual(player);
    expect(ensureClientProfile).toHaveBeenCalledWith("u_web");
    expect(created).toBe(true);
  });

  it("asks an anonymous visitor to sign in and never bootstraps", async () => {
    getCurrentUser.mockResolvedValue(null);
    await expect(requirePlayer()).rejects.toThrow("NEXT_REDIRECT:/signin");
    expect(ensureClientProfile).not.toHaveBeenCalled();
  });

  it("sends a venue account to its own side", async () => {
    ensureClientProfile.mockRejectedValue(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    await expect(requirePlayer()).rejects.toThrow("NEXT_REDIRECT:/venue");
  });

  it("lets any other failure reach the error screen", async () => {
    ensureClientProfile.mockRejectedValue(new Error("database is down"));
    await expect(requirePlayer()).rejects.toThrow("database is down");
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("the /app layout", () => {
  const answer = (onError?: (e: unknown) => void) =>
    renderToReadableStream(
      <main>
        <AppGuardLayout>the placeholder</AppGuardLayout>
      </main>,
      { onError },
    );
  async function thrown() {
    const messages: string[] = [];
    await (
      await answer((e) => messages.push((e as Error).message))
    ).allReady;
    return messages;
  }

  it("shows what is under it without waiting for the account", async () => {
    getCurrentUser.mockReturnValue(new Promise(() => {})); // no answer yet
    const { value } = await (await answer()).getReader().read();
    expect(new TextDecoder().decode(value)).toContain("the placeholder");
  });

  it("still sends an anonymous visitor and a venue account away by itself", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect(await thrown()).toEqual(["NEXT_REDIRECT:/signin"]);
    getCurrentUser.mockResolvedValue(player);
    ensureClientProfile.mockRejectedValue(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    expect(await thrown()).toEqual(["NEXT_REDIRECT:/venue"]);
  });

  it("lets a player stay", async () => {
    expect(await thrown()).toEqual([]);
  });
});

// The layout no longer holds the pages back, so each page has to. This finds every page
// under /app by itself, new ones included.
type Page = (props: object) => Promise<unknown>;
const pages = Object.entries(import.meta.glob<{ default: Page }>("./**/page.tsx"));

it("every page has its own placeholder beside it", () => {
  const beside = Object.keys(import.meta.glob("./**/loading.tsx"));
  expect(beside).toEqual(pages.map(([path]) => path.replace("page.tsx", "loading.tsx")));
});

describe.each(pages)("%s", (_, load) => {
  const open = async () => {
    const { default: Page } = await load();
    return Page({
      params: Promise.resolve({ id: "019b4a00-0000-7000-8000-000000000001" }),
      searchParams: Promise.resolve({ venue: "019b4a00-0000-7000-8000-000000000001" }),
    });
  };

  it("gives an anonymous visitor nothing", async () => {
    getCurrentUser.mockResolvedValue(null);
    await expect(open()).rejects.toThrow("NEXT_REDIRECT:/signin");
    expect(touchDb).not.toHaveBeenCalled();
  });

  it("gives a venue account nothing", async () => {
    ensureClientProfile.mockRejectedValue(new AuthError("WRONG_ACCOUNT_TYPE", 403));
    await expect(open()).rejects.toThrow("NEXT_REDIRECT:/venue");
    expect(touchDb).not.toHaveBeenCalled();
  });
});
