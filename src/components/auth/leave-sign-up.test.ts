// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openInsteadOfSignUp } from "./leave-sign-up";
import { newPage } from "./use-leave";

const go = vi.spyOn(window.history, "go");
const open = vi.spyOn(newPage, "openInstead").mockImplementation(() => {});

// The history as the browser tells it, with the last page on screen. "!" marks another document.
function behind(...pages: string[]) {
  const entries = pages.map((page, index) => ({
    index,
    url: page ? `https://squad.test${page.replace("!", "")}` : null,
    sameDocument: !page.startsWith("!"),
  }));
  vi.stubGlobal("navigation", { currentEntry: entries.at(-1), entries: () => entries });
}

beforeEach(() => {
  vi.clearAllMocks();
  go.mockImplementation(() => window.dispatchEvent(new PopStateEvent("popstate")));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([
  ["all of sign-up", ["/welcome", "/welcome#sports", "/signup?next=%2Fapp", "/intent"], -3],
  ["a look at venue setup", ["/signup", "/intent", "/venue/setup", "/intent"], -3],
  ["only what follows the page it began on", ["/signup", "/g/1", "/signup", "/intent"], -1],
  ["only what this page can reach", ["!/welcome", "/signup", "/intent"], -1],
  ["nothing hidden from it", ["", "/signup", "/intent"], -1],
])("opens a page instead of %s", async (_, pages, steps) => {
  behind(...pages);
  await openInsteadOfSignUp("/venue");
  expect(go).toHaveBeenCalledExactlyOnceWith(steps);
  expect(open).toHaveBeenCalledExactlyOnceWith("/venue");
  expect(go.mock.invocationCallOrder[0]).toBeLessThan(open.mock.invocationCallOrder[0]);
});

it("opens it instead of this screen when nothing of sign-up is behind it", async () => {
  behind("/app", "/intent");
  await openInsteadOfSignUp("/venue");
  expect(go).not.toHaveBeenCalled();
  expect(open).toHaveBeenCalledExactlyOnceWith("/venue");
});

it("opens it instead of this screen in a browser that can't tell what is behind", async () => {
  await openInsteadOfSignUp("/venue");
  expect(go).not.toHaveBeenCalled();
  expect(open).toHaveBeenCalledExactlyOnceWith("/venue");
});

it("opens it when the browser never answers", async () => {
  vi.useFakeTimers();
  go.mockImplementation(() => {});
  behind("/signup", "/intent");
  const opened = openInsteadOfSignUp("/venue");
  expect(open).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1000);
  await opened;
  expect(open).toHaveBeenCalledExactlyOnceWith("/venue");
});
