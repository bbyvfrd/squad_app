// src/app/(venue)/layout.test.tsx
// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import VenueLayout from "./layout";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: vi.fn() }));

it("frames the screen and shows toasts, with no top bar of its own", async () => {
  render(await VenueLayout({ children: "the screen" }));
  expect(screen.getByRole("main")).toHaveTextContent("the screen");
  expect(screen.queryByText("SQUAD Venues")).not.toBeInTheDocument();
  act(() => toast({ message: "Venue published", variant: "success" }));
  expect(screen.getByText("Venue published")).toBeInTheDocument();
});
