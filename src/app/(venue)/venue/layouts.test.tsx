import { beforeEach, describe, expect, it, vi } from "vitest";

// redirect() throws in Next to halt rendering; the mock does the same.
const { redirect, getCurrentUser, getAccountType } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  getCurrentUser: vi.fn(),
  getAccountType: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser }));
vi.mock("@/lib/auth/account", () => ({ getAccountType }));

import OwnerLayout from "./(owner)/layout";
import SetupLayout from "./setup/layout";

const children = "child" as unknown as React.ReactNode;

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ id: "u1", email: "u@example.com" });
});

describe.each([
  { name: "the owner's pages", Layout: OwnerLayout, open: "venue" as const },
  { name: "venue setup", Layout: SetupLayout, open: null },
])("$name", ({ Layout, open }) => {
  it("ask a signed-out visitor to sign in, without reading an account", async () => {
    getCurrentUser.mockResolvedValue(null);
    await expect(Layout({ children })).rejects.toThrow("NEXT_REDIRECT:/signin");
    expect(getAccountType).not.toHaveBeenCalled();
  });

  it("send a player to /app", async () => {
    getAccountType.mockResolvedValue("player");
    await expect(Layout({ children })).rejects.toThrow("NEXT_REDIRECT:/app");
  });

  it("open for the right account", async () => {
    getAccountType.mockResolvedValue(open);
    await expect(Layout({ children })).resolves.toEqual(<>{children}</>);
    expect(getAccountType).toHaveBeenCalledWith("u1");
  });
});

it("an undecided account is sent from the owner's pages to setup", async () => {
  getAccountType.mockResolvedValue(null);
  await expect(OwnerLayout({ children })).rejects.toThrow("NEXT_REDIRECT:/venue/setup");
});

it("a venue account is sent from setup to its venues", async () => {
  getAccountType.mockResolvedValue("venue");
  await expect(SetupLayout({ children })).rejects.toThrow("NEXT_REDIRECT:/venue");
});
