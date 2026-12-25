// src/components/booking/edit-game-form.test.tsx
// CreateGameForm with `editing`.
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { BookingClientError, bookingClient } from "@/lib/booking/client";
import type { GameFields } from "@/lib/booking/edit";
import { CreateGameForm } from "./create-game-form";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/venues/client", () => ({ venuesClient: { list: vi.fn() } }));
vi.mock("@/lib/booking/client", async (orig) => ({
  ...(await orig<typeof import("@/lib/booking/client")>()),
  bookingClient: { createGame: vi.fn(), editGame: vi.fn() },
}));

const FIELDS: GameFields = {
  sport: "football",
  title: "Tuesday Pickup",
  date: "2099-06-02",
  start: "19:30",
  end: "",
  capacity: 10,
  place: { name: "School yard", city: "baku", point: null, googlePlace: null },
  skillLevel: null,
  notes: "",
};
const EDITING = { id: "g1", confirmed: 8, waiting: 1, full: false };
const show = (editing: Partial<typeof EDITING> = {}, fields: Partial<GameFields> = {}) =>
  render(
    <CreateGameForm
      venues={false}
      fields={{ ...FIELDS, ...fields }}
      editing={{ ...EDITING, ...editing }}
    />,
  );
const change = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () =>
  act(async () => fireEvent.click(screen.getByRole("button", { name: "Save changes" })));

beforeEach(() => vi.resetAllMocks());

describe("editing a game", () => {
  it("sends only the changes, then returns to the game", async () => {
    show();
    change(/title/i, "Wednesday Pickup");
    await save();
    expect(bookingClient.editGame).toHaveBeenCalledWith("g1", { title: "Wednesday Pickup" });
    expect(toast).toHaveBeenCalledWith({ message: "Changes saved", variant: "success" });
    expect(router.replace).toHaveBeenCalledWith("/app/games/g1");
    expect(bookingClient.createGame).not.toHaveBeenCalled();
  });
  it("sends nothing when nothing changed", async () => {
    show();
    await save();
    expect(bookingClient.editGame).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith("/app/games/g1");
  });
  it("keeps the sport", () => {
    show();
    expect(screen.queryByRole("button", { name: "Football" })).toBeNull();
    expect(screen.getByText(/so it stays/)).toBeInTheDocument();
  });
  it("stops the capacity at the confirmed players", () => {
    show({ confirmed: 10 });
    expect(screen.getByRole("button", { name: "Decrease Capacity" })).toBeDisabled();
    expect(screen.getByText("10 players are confirmed, so it can't go lower.")).toBeInTheDocument();
  });
  it("points an organizer with a waitlist at more spots", () => {
    show({ confirmed: 10, waiting: 3, full: true });
    expect(
      screen.getByText("Add spots to approve players from the waitlist (3)."),
    ).toBeInTheDocument();
  });
  it("says who sees a new time or place, and nothing for the rest", () => {
    show();
    const note = () => screen.getByRole("status");
    change(/title/i, "Renamed");
    expect(note()).toBeEmptyDOMElement();
    change(/start time/i, "20:00");
    expect(note()).toHaveTextContent("8 players see what changed. Nobody loses their spot.");
    change(/start time/i, "19:30");
    expect(note()).toBeEmptyDOMElement();
  });
  it("puts a refused capacity beside its field and gets the new minimum", async () => {
    vi.mocked(bookingClient.editGame).mockRejectedValue(
      new BookingClientError("SPOTS_TAKEN", 409, "More players are confirmed than that."),
    );
    show();
    fireEvent.click(screen.getByRole("button", { name: "Decrease Capacity" }));
    await save();
    expect(screen.getByText("More players are confirmed than that.")).toBeInTheDocument();
    expect(router.refresh).toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
  it("says why nothing was saved, and can be tried again", async () => {
    vi.mocked(bookingClient.editGame).mockRejectedValueOnce(
      new BookingClientError("GAME_STARTED", 409, "This game has started."),
    );
    show();
    change(/title/i, "Too late");
    await save();
    expect(screen.getByRole("alert")).toHaveTextContent("This game has started.");
    expect(screen.getByRole("alert")).toHaveTextContent("Your changes were not saved.");
    await save();
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
  });
});
