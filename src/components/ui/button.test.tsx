// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button, ButtonLink } from "./button";

describe("Button", () => {
  it("composes variant and size classes and defaults type=button", () => {
    render(
      <Button variant="primary" size="sm">
        Request spot
      </Button>,
    );
    const b = screen.getByRole("button", { name: "Request spot" });
    expect(b).toHaveClass("sq-btn", "sq-btn-primary", "sq-btn-sm");
    expect(b).toHaveAttribute("type", "button");
  });
});

describe("ButtonLink", () => {
  it("is a link with the button look", () => {
    render(
      <ButtonLink href="/app/games/new" variant="outline" size="sm" className="w-full">
        Create game
      </ButtonLink>,
    );
    const link = screen.getByRole("link", { name: "Create game" });
    expect(link).toHaveAttribute("href", "/app/games/new");
    expect(link).toHaveClass("sq-btn", "sq-btn-outline", "sq-btn-sm", "w-full");
  });
});
