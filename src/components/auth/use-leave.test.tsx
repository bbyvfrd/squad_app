// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { newPage, useLeave } from "./use-leave";

vi.spyOn(newPage, "openInstead").mockImplementation(() => {});

const shown = (persisted: boolean) =>
  act(() => {
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));
  });

describe("useLeave", () => {
  it("stays busy until the next page shows, and is ready again when Back brings this one up", () => {
    const { result } = renderHook(() => useLeave());
    expect(result.current[0]).toBe(false);
    act(() => result.current[1]("/app"));
    expect(newPage.openInstead).toHaveBeenCalledWith("/app");
    expect(result.current[0]).toBe(true);
    shown(false);
    expect(result.current[0]).toBe(true);
    shown(true);
    expect(result.current[0]).toBe(false);
  });
});
