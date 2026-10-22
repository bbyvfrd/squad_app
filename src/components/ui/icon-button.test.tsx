// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IconButton, IconLink } from "./icon-button";

describe("IconButton", () => {
  it("requires and applies an accessible name", () => {
    render(<IconButton icon="tune" label="Filters" />);
    expect(screen.getByRole("button", { name: "Filters" })).toHaveClass("sq-iconbtn");
  });
});

describe("IconLink", () => {
  it("is a named link with the icon button look", () => {
    render(<IconLink href="/app/games" icon="arrow_back" label="Back" />);
    const link = screen.getByRole("link", { name: "Back" });
    expect(link).toHaveAttribute("href", "/app/games");
    expect(link).toHaveClass("sq-iconbtn");
  });
});
