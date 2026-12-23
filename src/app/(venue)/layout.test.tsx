// src/app/(venue)/layout.test.tsx
// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { toast } from "@/components/ui/toast";
import VenueLayout from "./layout";

it("frames the screen and shows toasts, with no top bar of its own", () => {
  render(<VenueLayout>the screen</VenueLayout>);
  expect(screen.getByRole("main")).toHaveTextContent("the screen");
  expect(screen.queryByText("SQUAD Venues")).not.toBeInTheDocument();
  act(() => toast({ message: "Venue published", variant: "success" }));
  expect(screen.getByText("Venue published")).toBeInTheDocument();
});
