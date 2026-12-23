// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AvatarStack } from "./avatar-stack";

describe("AvatarStack", () => {
  it("renders two players who share a name without a duplicate key error", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<AvatarStack names={["Elvin Q", "Elvin Q"]} />);
    expect(screen.getAllByText("EQ")).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
