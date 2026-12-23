// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FilterButton, FilterSheet } from "./filter-sheet";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}));

// Every count that was asked for, to be answered in any order.
type Asked = { path: string; answer: (body: unknown, status?: number) => void; drop: () => void };
let asked: Asked[] = [];

beforeEach(() => {
  asked = [];
  push.mockReset();
  // jsdom has no showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (path: string) =>
        new Promise<Response>((resolve, reject) =>
          asked.push({
            path,
            answer: (body, status = 200) => resolve(Response.json(body, { status })),
            drop: () => reject(new TypeError("Failed to fetch")),
          }),
        ),
    ),
  );
});

// A list of courts, narrowed by one word.
function Courts() {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("none");
  return (
    <>
      <FilterButton on={0} onClick={() => setOpen(true)} />
      <FilterSheet
        open={open}
        onClose={() => setOpen(false)}
        onReset={() => setWord("none")}
        href={`/courts?word=${word}`}
        countPath={`/api/courts/count?word=${word}`}
        noun={{ one: "court", many: "courts" }}
      >
        {["clay", "grass"].map((w) => (
          <button key={w} type="button" onClick={() => setWord(w)}>
            {w}
          </button>
        ))}
      </FilterSheet>
    </>
  );
}
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const show = () => screen.getByRole("button", { name: /^Show/ });
const settle = (run: () => void) =>
  act(async () => {
    run();
    await new Promise((done) => setTimeout(done));
  });
const status = () => within(screen.getByRole("dialog")).getByRole("status");
const said = () => status().textContent;
function open() {
  render(<Courts />);
  tap("Filters");
}

describe("FilterSheet", () => {
  it("asks for nothing until it is open", () => {
    render(<Courts />);
    expect(asked).toEqual([]);
  });

  it("shows and announces how many the choices leave, and keeps the focus", async () => {
    open();
    expect(show()).toHaveTextContent("Show courts");
    await settle(() => asked[0]!.answer({ total: 12 }));
    expect(show()).toHaveTextContent("Show 12 courts");
    expect(said()).toBe("12 courts");

    const clay = screen.getByRole("button", { name: "clay" });
    clay.focus();
    tap("clay");
    expect(status()).toHaveAttribute("aria-busy", "true");
    expect(asked[1]!.path).toBe("/api/courts/count?word=clay");
    await settle(() => asked[1]!.answer({ total: 1 }));
    expect(show()).toHaveTextContent("Show 1 court");
    expect(status()).toHaveAttribute("aria-busy", "false");
    expect(said()).toBe("1 court");
    expect(clay).toHaveFocus();
  });

  it("keeps the last number for a moment, and drops it when the new one is slow", async () => {
    vi.useFakeTimers();
    try {
      open();
      await act(async () => asked[0]!.answer({ total: 12 }));
      expect(show()).toHaveTextContent("Show 12 courts");
      tap("clay");
      act(() => vi.advanceTimersByTime(100));
      expect(show()).toHaveTextContent("Show 12 courts");
      act(() => vi.advanceTimersByTime(900));
      expect(show()).toHaveTextContent("Show courts");
      await act(async () => asked[1]!.answer({ total: 3 }));
      expect(show()).toHaveTextContent("Show 3 courts");
      act(() => vi.advanceTimersByTime(1000));
      expect(show()).toHaveTextContent("Show 3 courts");
    } finally {
      vi.useRealTimers();
    }
  });

  it("drops an answer that a later choice has overtaken", async () => {
    open();
    tap("clay");
    tap("grass");
    expect(asked).toHaveLength(3);
    await settle(() => asked[2]!.answer({ total: 7 }));
    await settle(() => asked[1]!.answer({ total: 99 }));
    await settle(() => asked[0]!.drop());
    expect(show()).toHaveTextContent("Show 7 courts");
    expect(said()).toBe("7 courts");
  });

  it("says so when nothing matches, and can still be applied", async () => {
    open();
    tap("clay");
    await settle(() => asked[1]!.answer({ total: 0 }));
    expect(show()).toHaveTextContent("Show 0 courts");
    expect(said()).toBe("No courts match");
    fireEvent.click(show());
    expect(push).toHaveBeenCalledWith("/courts?word=clay");
  });

  it.each<[string, (a: Asked) => void]>([
    ["the network is down", (a) => a.drop()],
    ["the server fails", (a) => a.answer({ error: { code: "UNEXPECTED" } }, 500)],
    ["the answer is not ours", (a) => a.answer({ welcome: "Free Wi-Fi" })],
  ])("applies without a number when %s", async (_, fail) => {
    open();
    await settle(() => asked[0]!.answer({ total: 12 }));
    tap("grass");
    await settle(() => fail(asked[1]!));
    expect(show()).toHaveTextContent("Show courts");
    expect(status()).toHaveAttribute("aria-busy", "false");
    expect(show()).toBeEnabled();
    expect(said()).toBe("");
    fireEvent.click(show());
    expect(push).toHaveBeenCalledWith("/courts?word=grass");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("applies before the count is known", () => {
    open();
    tap("clay");
    fireEvent.click(show());
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/courts?word=clay");
  });

  it("goes nowhere when it is closed or reset", async () => {
    open();
    tap("clay");
    tap("Reset");
    expect(asked.at(-1)!.path).toBe("/api/courts/count?word=none");
    tap("Close");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("FilterButton", () => {
  it("shows and says how many filters are on", () => {
    const { rerender } = render(<FilterButton on={0} onClick={() => {}} />);
    expect(screen.getByRole("button", { name: "Filters" })).not.toHaveTextContent(/\d/);
    rerender(<FilterButton on={2} onClick={() => {}} />);
    expect(screen.getByRole("button", { name: "Filters, 2 on" })).toHaveTextContent("2");
  });
});
