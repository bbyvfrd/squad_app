// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "./status-badge";

describe("StatusBadge", () => {
  it("renders requested as Pending with the warning-wash class", () => {
    render(<StatusBadge kind="participation" status="requested" />);
    const el = screen.getByText("Pending");
    expect(el).toHaveClass("sq-badge", "is-waiting");
  });
  it("no longer calls a game open once it has started", () => {
    const { container, rerender } = render(<StatusBadge kind="game" status="open" />);
    expect(screen.getByText("Open")).toBeInTheDocument();
    rerender(<StatusBadge kind="game" status="open" started />);
    expect(container).toBeEmptyDOMElement();
    rerender(<StatusBadge kind="game" status="full" started />);
    expect(screen.getByText("Full")).toBeInTheDocument();
  });
  it("renders a viewer badge from the viewer's relationship to the game", () => {
    render(<StatusBadge kind="viewer" status="removed" />);
    expect(screen.getByText("Removed")).toBeInTheDocument();
  });
});
