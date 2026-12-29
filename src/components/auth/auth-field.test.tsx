// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AuField } from "./auth-field";

describe("AuField", () => {
  it("renders its label and a real input", () => {
    render(<AuField label="Email" value="" onChange={() => {}} />);
    expect(screen.getByText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("calls onChange with the typed value", () => {
    const onChange = vi.fn();
    render(<AuField label="Email" value="" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    expect(onChange).toHaveBeenCalledWith("a@b.co");
  });

  it("reads its hint with the input", () => {
    render(<AuField label="Password" value="" onChange={() => {}} hint="At least 8 characters" />);
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("At least 8 characters");
  });

  // A saved password, or fast typing, comes before React does.
  it("takes over what was filled in before React ran", async () => {
    function Form() {
      const [value, setValue] = useState("");
      return (
        <>
          <AuField label="Email" value={value} onChange={setValue} />
          <output>{value}</output>
        </>
      );
    }
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(<Form />);
    container.querySelector("input")!.value = "a@b.co";
    await act(async () => void hydrateRoot(container, <Form />));
    expect(container.querySelector("output")).toHaveTextContent("a@b.co");
    expect(container.querySelector("input")).toHaveValue("a@b.co");
    container.remove();
  });
});
