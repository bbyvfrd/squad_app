// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountType, SessionUser } from "@/lib/auth/types";

const mocks = vi.hoisted(() => ({ pathname: "/intent", session: vi.fn(), open: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("@/lib/auth/client", () => ({ authClient: { session: () => mocks.session() } }));
vi.mock("./leave-sign-up", () => ({ openInsteadOfSignUp: mocks.open }));

const account = (accountType: AccountType | null): SessionUser => ({
  id: "u1",
  email: "a@b.co",
  accountType,
});
const screenShows = () => screen.queryByText("Pick your sports") !== null;
const splashShows = () => screen.queryByText("Warming up the pitch") !== null;

let expectOwner: () => void;
let OwnerGoesHome: (props: { children: ReactNode }) => ReactNode;

// Shows the screen, and gives the way to answer who is signed in.
function show(pathname = "/intent") {
  mocks.pathname = pathname;
  let answer = (_: SessionUser | null) => {};
  let fail = () => {};
  mocks.session.mockReturnValue(
    new Promise((resolve, reject) => {
      answer = resolve;
      fail = () => reject(new Error("offline"));
    }),
  );
  render(<OwnerGoesHome>Pick your sports</OwnerGoesHome>);
  return {
    answer: (user: SessionUser | null) => act(async () => answer(user)),
    fail: () => act(async () => fail()),
  };
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.resetModules(); // it remembers what to expect for as long as the page is open
  ({ expectOwner, OwnerGoesHome } = await import("./owner-goes-home"));
});

describe("OwnerGoesHome", () => {
  it.each(["/welcome", "/signup", "/signin", "/intent"])(
    "sends a venue account home from %s",
    async (pathname) => {
      const { answer } = show(pathname);
      await answer(account("venue"));
      expect(mocks.open).toHaveBeenCalledExactlyOnceWith("/venue");
      expect(screenShows()).toBe(false);
    },
  );

  it.each([
    ["a visitor", null],
    ["an account that has not chosen", account(null)],
    ["a player", account("player")],
  ])("leaves the screen to %s, and shows it at once", async (_, user) => {
    const { answer } = show();
    expect(screenShows()).toBe(true);
    await answer(user);
    expect(screenShows()).toBe(true);
    expect(mocks.open).not.toHaveBeenCalled();
  });

  it("shows nothing of the screen to an account that has just become a venue's", async () => {
    expectOwner();
    const { answer } = show();
    expect(screenShows()).toBe(false);
    expect(splashShows()).toBe(true);
    await answer(account("venue"));
    expect(mocks.open).toHaveBeenCalledExactlyOnceWith("/venue");
    expect(splashShows()).toBe(true);
  });

  it("shows the screen after all when they have signed out, now and from then on", async () => {
    expectOwner();
    await show("/welcome").answer(null);
    expect(screenShows()).toBe(true);
    expect(mocks.open).not.toHaveBeenCalled();
    cleanup();
    show("/signup");
    expect(screenShows()).toBe(true);
  });

  it("shows the screen when there is no answer", async () => {
    expectOwner();
    await show().fail();
    expect(screenShows()).toBe(true);
    expect(mocks.open).not.toHaveBeenCalled();
  });

  it.each(["/forgot", "/boot"])("leaves %s to everyone", async (pathname) => {
    expectOwner();
    show(pathname);
    expect(screenShows()).toBe(true);
    expect(mocks.session).not.toHaveBeenCalled();
  });
});
