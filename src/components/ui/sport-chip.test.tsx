// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SportGlyph, SportTint } from "./sport-chip";

describe("SportTint", () => {
  it("applies the canonical sport hue (football is soccer) and keeps the caller's class", () => {
    const { container } = render(
      <SportTint sport="football" className="v1-hero">
        band
      </SportTint>,
    );
    const el = container.firstElementChild;
    expect(el).toHaveClass("sqapp-sport-tint", "sq-sport-soccer", "v1-hero");
    expect(el).toHaveTextContent("band");
  });
});

describe("SportGlyph", () => {
  it("is a decorative tile in the sport hue with the sport's icon", () => {
    const { container } = render(<SportGlyph sport="gym" className="v1-hero-glyph" />);
    const el = container.firstElementChild;
    expect(el).toHaveClass("sqapp-sport-glyph", "sq-sport-gym", "v1-hero-glyph");
    expect(el).toHaveTextContent("fitness_center");
    expect(el?.querySelector(".sq-icon")).toHaveAttribute("aria-hidden", "true");
  });
});
