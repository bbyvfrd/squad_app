// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { SportTag } from "./sport-tag";

it("names a sport on its own tint, with a decorative icon", () => {
  const { container } = render(<SportTag sport="football" />);
  const el = container.firstElementChild;
  expect(el).toHaveClass("sqapp-sport-tag", "sq-sport-soccer");
  expect(el).toHaveTextContent("Football");
  expect(el?.querySelector(".sq-icon")).toHaveAttribute("aria-hidden", "true");
});
