// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ClientError from "./error";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

describe("client error screen", () => {
  it("says the screen did not load and retries, without the error's details", () => {
    const retry = vi.fn();
    const props = { retry, error: new Error("connect ECONNREFUSED 10.0.0.1:5432") };
    render(<ClientError {...props} />);
    expect(screen.getByRole("heading", { name: "This screen didn't load" })).toBeInTheDocument();
    expect(screen.getByText("Check your connection, then try again.")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ECONNREFUSED|5432/);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
