// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ProfileError from "./error";
import Loading from "./loading";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light" }) }));

const title = () => screen.getByRole("heading", { level: 1, name: "Profile" });

describe("Profile states", () => {
  it("loading keeps the heading, so it doesn't move", () => {
    render(<Loading />);
    expect(title()).toBeInTheDocument();
  });

  it("an error says so, tries again and still lets the player sign out", () => {
    const retry = vi.fn();
    const props = { retry, error: new Error("connect ECONNREFUSED") };
    render(<ProfileError {...props} />);
    expect(title()).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your profile didn't load" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ECONNREFUSED/);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});
