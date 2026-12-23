import { describe, expect, it } from "vitest";
import { takeTime } from "./stage-renderer";

describe("takeTime", () => {
  it("runs in real time, then eases to a stop on the last frame", () => {
    expect(takeTime(0, 3)).toEqual([0, false]);
    expect(takeTime(1.5, 3)).toEqual([1.5, false]);
    expect(takeTime(2.65, 3)).toEqual([2.65, false]);
    const [easing, moving] = takeTime(3, 3);
    expect(easing).toBeGreaterThan(2.65);
    expect(easing).toBeLessThan(3);
    expect(moving).toBe(false);
    expect(takeTime(3.35, 3)).toEqual([3, true]);
  });

  it("stays on the last frame, and never runs before the first", () => {
    expect(takeTime(60, 3)).toEqual([3, true]);
    expect(takeTime(-0.01, 3)).toEqual([0, false]);
  });
});
