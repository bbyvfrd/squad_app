// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { goBack } from "./go-back";

const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
const answer = () => window.dispatchEvent(new PopStateEvent("popstate"));

beforeEach(() => {
  vi.useFakeTimers();
  back.mockClear();
});
afterEach(() => vi.useRealTimers());

it("goes back once until the browser has answered", async () => {
  const first = goBack();
  const second = goBack();
  expect(back).toHaveBeenCalledTimes(1);
  answer();
  await Promise.all([first, second]);
  const third = goBack();
  expect(back).toHaveBeenCalledTimes(2);
  answer();
  await third;
});

it("works again when the browser never answered", async () => {
  const lost = goBack();
  await vi.advanceTimersByTimeAsync(1000);
  await lost;
  void goBack();
  expect(back).toHaveBeenCalledTimes(2);
  answer();
});
