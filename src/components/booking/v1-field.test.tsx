// src/components/booking/v1-field.test.tsx
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SPORT_KEYS } from "@/lib/booking/types";
import { sportLabel } from "@/lib/ui/mappings";
import { SportGrid, V1Field } from "./v1-field";

describe("V1Field", () => {
  it("describes the input by its hint, and by the error instead while there is one", () => {
    const field = (error?: string) => (
      <V1Field name="phone" label="Phone" required hint="Players call this number." error={error}>
        {(control) => <input {...control} />}
      </V1Field>
    );
    const { rerender } = render(field());
    const input = screen.getByLabelText(/phone/i);
    expect(input).toHaveAccessibleDescription("Players call this number.");
    expect(input).not.toBeInvalid();

    rerender(field("Enter a phone number"));
    expect(input).toHaveAccessibleDescription("Enter a phone number");
    expect(input).toBeInvalid();
    expect(screen.queryByText("Players call this number.")).not.toBeInTheDocument();
  });
  it("shows a character count next to the label, outside the input's name", () => {
    render(
      <V1Field name="description" label="Description" count="12 / 1000">
        {(control) => <textarea {...control} />}
      </V1Field>,
    );
    expect(screen.getByText("12 / 1000")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveAccessibleName("Description · Optional");
  });
});

describe("SportGrid", () => {
  it("offers every sport, marks the chosen ones and reports a tap", () => {
    const onToggle = vi.fn();
    render(<SportGrid selected={["football", "tennis"]} onToggle={onToggle} />);
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(
      SPORT_KEYS.map(sportLabel),
    );
    expect(
      screen.getAllByRole("button", { pressed: true }).map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Football", "Tennis"]);
    fireEvent.click(screen.getByRole("button", { name: "Padel" }));
    expect(onToggle).toHaveBeenCalledWith("padel");
  });
  it("ticks the chosen sports only when several can be chosen", () => {
    const grid = (multiple?: boolean) => (
      <SportGrid selected={["football"]} onToggle={() => {}} multiple={multiple} />
    );
    const { rerender } = render(grid());
    const tile = screen.getByRole("button", { name: "Football" });
    expect(tile).not.toHaveTextContent("check");
    rerender(grid(true));
    expect(tile).toHaveTextContent("check");
    expect(screen.getByRole("button", { name: "Tennis" })).not.toHaveTextContent("check");
  });
});
