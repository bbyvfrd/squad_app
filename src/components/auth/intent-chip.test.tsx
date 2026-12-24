// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IntentChip } from "./intent-chip";

describe("IntentChip", () => {
  it("shows and says whether it is picked, and reports a tap", () => {
    const onToggle = vi.fn();
    const chip = (on: boolean) => (
      <IntentChip label="Padel" icon="sports_tennis" on={on} onToggle={onToggle} />
    );
    const { rerender } = render(chip(false));
    const button = screen.getByRole("button", { name: "Padel" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).not.toHaveClass("is-on");

    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
    rerender(chip(true));
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toHaveClass("is-on");
  });
});
