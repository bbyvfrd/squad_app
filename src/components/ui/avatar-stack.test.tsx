// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AvatarStack } from "./avatar-stack";

const person = (n: number) => ({ id: `u${n}`, name: "Elvin Q", picture: `/avatars/man-${n}.svg` });
const pictures = () => [...document.querySelectorAll("img")].map((img) => img.getAttribute("src"));

describe("AvatarStack", () => {
  it("shows everyone's picture, also of two players who share a name", () => {
    render(<AvatarStack people={[person(1), person(2)]} />);
    expect(screen.getByLabelText("2 going")).toBeInTheDocument();
    expect(pictures()).toEqual(["/avatars/man-1.svg", "/avatars/man-2.svg"]);
  });

  it("counts the ones that don't fit", () => {
    render(<AvatarStack people={[1, 2, 3, 4, 5].map(person)} max={3} />);
    expect(pictures()).toHaveLength(3);
    expect(screen.getByText("+2")).toBeInTheDocument();
  });
});
