// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChipLink } from "./chip";

describe("ChipLink", () => {
  it("is a chip-look link that marks only the active one as the current page", () => {
    render(
      <>
        <ChipLink href="/app/games" active>
          All
        </ChipLink>
        <ChipLink href="/app/games?sport=padel">Padel</ChipLink>
      </>,
    );
    const all = screen.getByRole("link", { name: "All" });
    expect(all).toHaveClass("sq-chip", "is-active");
    expect(all).toHaveAttribute("aria-current", "page");
    expect(all).not.toHaveAttribute("aria-pressed");
    const padel = screen.getByRole("link", { name: "Padel" });
    expect(padel).toHaveAttribute("href", "/app/games?sport=padel");
    expect(padel).not.toHaveClass("is-active");
    expect(padel).not.toHaveAttribute("aria-current");
  });
});
