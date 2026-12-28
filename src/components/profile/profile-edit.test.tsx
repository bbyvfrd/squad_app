// src/components/profile/profile-edit.test.tsx
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { DetailsCard } from "./details-card";
import { LevelRow } from "./level-row";
import { SportsRow } from "./sports-row";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));

// jsdom has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

const server = vi.fn();
const answers = (status: number, body: unknown) =>
  server.mockImplementationOnce(async () => new Response(JSON.stringify(body), { status }));
const saved = () => answers(200, { profile: {}, skill: {} });
const refuses = () =>
  answers(400, { error: { code: "INVALID_INPUT", message: "Check your details and try again." } });
const breaks = () =>
  answers(500, { error: { code: "UNEXPECTED", message: "Something went wrong. Try again." } });
const noAnswer = () => server.mockRejectedValueOnce(new TypeError("Failed to fetch"));
const sent = (call = 0) => {
  const [path, init] = server.mock.calls[call];
  return [init.method, path, JSON.parse(init.body)];
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", server);
});
afterEach(() => vi.unstubAllGlobals());

const cities = [
  { key: "baku", name: "Baku" },
  { key: "ganja", name: "Ganja" },
];
const card = (city: (typeof cities)[number] | null = null) =>
  render(
    <DetailsCard
      name="Leyla Aliyeva"
      email="leyla@example.com"
      city={city}
      cities={cities}
      picture={{ picture: "/avatars/any-1.svg", avatar: "any-1", hasPhoto: false }}
    />,
  );

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tap = (name: string | RegExp) => fireEvent.click(button(name));
const nameBox = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
const cityBox = () => screen.getByRole<HTMLSelectElement>("combobox", { name: /^City/ });
const type = (value: string) => fireEvent.change(nameBox(), { target: { value } });
const pick = (value: string) => fireEvent.change(cityBox(), { target: { value } });
const closed = () => expect(screen.queryByRole("dialog")).toBeNull();

describe("changing the name and city", () => {
  it("starts from what is saved, and saves both", async () => {
    card(cities[0]);
    tap("Edit your details");
    expect(nameBox()).toHaveValue("Leyla Aliyeva");
    expect(cityBox()).toHaveValue("baku");
    type("  Leyla A ");
    pick("ganja");
    saved();
    tap("Save");
    await waitFor(closed);
    expect(sent()).toEqual(["PATCH", "/api/v1/me/profile", { name: "Leyla A", city: "ganja" }]);
    expect(toast).toHaveBeenCalledWith({ message: "Details saved", variant: "success" });
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("clears the city", async () => {
    card(cities[0]);
    tap("Edit your details");
    fireEvent.change(cityBox(), { target: { value: "" } });
    saved();
    tap("Save");
    await waitFor(closed);
    expect(sent()[2]).toMatchObject({ city: "" });
  });

  it("asks for a name, and sends nothing without one", () => {
    card();
    tap("Edit your details");
    type("   ");
    tap("Save");
    expect(nameBox()).toHaveAccessibleDescription(/Enter your name/);
    expect(nameBox()).toHaveFocus();
    expect(server).not.toHaveBeenCalled();
    type("Leyla");
    expect(nameBox()).not.toHaveAttribute("aria-invalid");
  });

  it("asks for a shorter one when an older name is over the limit", () => {
    card();
    tap("Edit your details");
    expect(nameBox()).toHaveAttribute("maxlength", "80");
    type("L".repeat(81));
    tap("Save");
    expect(nameBox()).toHaveAccessibleDescription(/Shorten your name/);
    expect(server).not.toHaveBeenCalled();
  });

  it("sends once for a double tap", async () => {
    card();
    tap("Edit your details");
    saved();
    const save = button("Save");
    act(() => {
      save.click();
      save.click();
    });
    await waitFor(closed);
    expect(server).toHaveBeenCalledTimes(1);
  });

  it("drops what was typed when closed without saving", () => {
    card();
    tap("Edit your details");
    type("Changed my mind");
    tap("Close");
    closed();
    tap("Edit your details");
    expect(nameBox()).toHaveValue("Leyla Aliyeva");
  });
});

describe("a change that isn't saved", () => {
  const change = () => {
    card();
    tap("Edit your details");
    type("Leyla New");
    pick("ganja");
  };
  const kept = () => {
    expect(nameBox()).toHaveValue("Leyla New");
    expect(cityBox()).toHaveValue("ganja");
  };

  it("offline: says it may be saved, keeps everything and doesn't refresh", async () => {
    change();
    noAnswer();
    tap("Save");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We could not confirm it was saved. It is safe to try again.");
    expect(alert.parentElement).toHaveFocus();
    kept();
    expect(router.refresh).not.toHaveBeenCalled(); // offline it would leave the page

    saved();
    tap("Save");
    await waitFor(closed);
    expect(sent(1)).toEqual(sent(0));
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("refused: says it wasn't saved and keeps everything", async () => {
    change();
    refuses();
    tap("Save");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Not saved");
    expect(alert).toHaveTextContent(
      "Check your details and try again. Nothing you entered is lost.",
    );
    kept();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("stays unsure after a refusal that follows a lost answer or a server failure", async () => {
    change();
    breaks();
    tap("Save");
    await screen.findByText(/could not confirm/);
    refuses();
    tap("Save");
    await screen.findByText(/^Check your details and try again\. We could not confirm/);
  });

  it("is still there after the sheet is closed and opened again", async () => {
    change();
    noAnswer();
    tap("Save");
    await screen.findByRole("alert");
    tap("Close");
    tap("Edit your details");
    kept();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("says so in a toast when the sheet was closed meanwhile", async () => {
    change();
    let fail = () => {};
    server.mockImplementationOnce(
      () => new Promise((_, reject) => (fail = () => reject(new TypeError("Failed to fetch")))),
    );
    tap("Save");
    tap("Close");
    await act(async () => fail());
    expect(toast).toHaveBeenCalledWith({
      message: "We could not confirm your change was saved",
      variant: "error",
    });
    tap("Edit your details");
    kept();
  });
});

describe("changing a level", () => {
  const levels = () => within(screen.getByRole("radiogroup", { name: "Your level" }));
  const row = (level: "amateur" | null) =>
    render(
      <ul>
        <LevelRow sport="padel" level={level} />
      </ul>,
    );

  it("sets the first one, with no way to save nothing", async () => {
    row(null);
    tap(/Padel.*Not set/);
    expect(screen.getByRole("dialog", { name: "Your padel level" })).toBeInTheDocument();
    expect(levels().getAllByRole("radio")).toHaveLength(5);
    expect(levels().queryByRole("radio", { checked: true })).toBeNull();
    expect(button("Save")).toBeDisabled();
    fireEvent.click(levels().getByRole("radio", { name: /Beginner/ }));
    saved();
    tap("Save");
    await waitFor(closed);
    expect(sent()).toEqual(["PUT", "/api/v1/me/sport-skills/padel", { level: "beginner" }]);
    expect(toast).toHaveBeenCalledWith({ message: "Level saved", variant: "success" });
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("starts from the saved one, and keeps the choice when it isn't saved", async () => {
    row("amateur");
    tap(/Padel.*Amateur/);
    expect(levels().getByRole("radio", { checked: true })).toHaveAccessibleName(/Amateur/);
    fireEvent.click(levels().getByRole("radio", { name: /Advanced/ }));
    noAnswer();
    tap("Save");
    await screen.findByRole("alert");
    expect(levels().getByRole("radio", { checked: true })).toHaveAccessibleName(/Advanced/);
    expect(router.refresh).not.toHaveBeenCalled();
  });
});

describe("changing the sports", () => {
  it("starts from what is saved, and sends the whole new list", async () => {
    render(<SportsRow sports={["football", "padel"]} />);
    tap(/^Your sports/);
    expect(button("Padel")).toHaveAttribute("aria-pressed", "true");
    tap("Padel");
    tap("Basketball");
    tap("Swimming");
    saved();
    tap("Save");
    await waitFor(closed);
    expect(sent()).toEqual([
      "PATCH",
      "/api/v1/me/profile",
      { sports: ["football", "basketball", "swimming"] },
    ]);
    expect(toast).toHaveBeenCalledWith({ message: "Sports saved", variant: "success" });
  });

  it("can clear them all", async () => {
    render(<SportsRow sports={["football"]} />);
    tap(/^Your sports/);
    tap("Football");
    saved();
    tap("Save");
    await waitFor(closed);
    expect(sent()[2]).toEqual({ sports: [] });
  });
});
