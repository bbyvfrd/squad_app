import { renderToReadableStream } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// redirect() throws in Next to halt rendering; the mock does the same. Any use of the
// database fails: whoever is sent away must be sent away before a single read.
const { redirect, getCurrentUser, getAccountType, touchDb } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  getCurrentUser: vi.fn(),
  getAccountType: vi.fn(),
  touchDb: vi.fn(() => {
    throw new Error("read the database");
  }),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", async (original) => ({ ...(await original()), redirect }));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser }));
vi.mock("@/lib/auth/account", () => ({ getAccountType }));
vi.mock("@/lib/db/client", () => ({ db: new Proxy({}, { get: touchDb }) }));

import { requireOwner, requireUndecided } from "@/lib/auth/guards";
import OwnerLayout from "./(owner)/layout";
import SetupLayout from "./setup/layout";

const user = { id: "u1", email: "u@example.com" };

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue(user);
});

// The layouts no longer hold the pages back, so each page has to. These find every page
// by themselves, new ones included.
type Page = (props: object) => Promise<unknown>;
const allPages = Object.entries(import.meta.glob<{ default: Page }>("./**/page.tsx"));

it("every page has its own placeholder beside it", () => {
  const beside = Object.keys(import.meta.glob("./**/loading.tsx"));
  expect(beside).toEqual(allPages.map(([path]) => path.replace("page.tsx", "loading.tsx")));
});

const setupPages = allPages.filter(([path]) => path.startsWith("./setup/"));
const ownerPages = allPages.filter(([path]) => !path.startsWith("./setup/"));

describe.each([
  {
    name: "the owner's pages",
    guard: requireOwner,
    Layout: OwnerLayout,
    pages: ownerPages,
    open: "venue",
    away: { player: "/app", undecided: "/venue/setup" },
  },
  {
    name: "venue setup",
    guard: requireUndecided,
    Layout: SetupLayout,
    pages: setupPages,
    open: null,
    away: { player: "/app", venue: "/venue" },
  },
])("$name", ({ guard, Layout, pages, open, away }) => {
  const wrong = Object.entries(away).map(([type, to]) => ({
    type: type === "undecided" ? null : type,
    to: `NEXT_REDIRECT:${to}`,
  }));
  const answer = (onError?: (e: unknown) => void) =>
    renderToReadableStream(
      <main>
        <Layout>the placeholder</Layout>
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

  it("open for the right account", async () => {
    getAccountType.mockResolvedValue(open);
    await expect(guard()).resolves.toEqual(user);
    expect(getAccountType).toHaveBeenCalledWith("u1");
    expect(await thrown()).toEqual([]);
  });

  it("show what is under the layout without waiting for the account", async () => {
    getCurrentUser.mockReturnValue(new Promise(() => {})); // no answer yet
    const { value } = await (await answer()).getReader().read();
    expect(new TextDecoder().decode(value)).toContain("the placeholder");
  });

  it("ask a signed-out visitor to sign in, without reading an account", async () => {
    getCurrentUser.mockResolvedValue(null);
    await expect(guard()).rejects.toThrow("NEXT_REDIRECT:/signin");
    expect(await thrown()).toEqual(["NEXT_REDIRECT:/signin"]);
    expect(getAccountType).not.toHaveBeenCalled();
  });

  it.each(wrong)("send a $type account to its own side", async ({ type, to }) => {
    getAccountType.mockResolvedValue(type);
    await expect(guard()).rejects.toThrow(to);
    expect(await thrown()).toEqual([to]);
  });

  it.each(pages)("%s gives neither of them anything", async (_, load) => {
    const { default: Page } = await load();
    const visit = () =>
      Page({
        params: Promise.resolve({ id: "019b4a00-0000-7000-8000-000000000001" }),
        searchParams: Promise.resolve({}),
      });
    getCurrentUser.mockResolvedValueOnce(null);
    await expect(visit()).rejects.toThrow("NEXT_REDIRECT:/signin");
    for (const { type, to } of wrong) {
      getAccountType.mockResolvedValue(type);
      await expect(visit()).rejects.toThrow(to);
    }
    expect(touchDb).not.toHaveBeenCalled();
  });
});
