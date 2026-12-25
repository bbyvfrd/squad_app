// src/components/booking/create-game-form.test.tsx
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { BookingClientError, bookingClient } from "@/lib/booking/client";
import type { GameFields } from "@/lib/booking/edit";
import { NOTES_MAX, TITLE_MAX } from "@/lib/booking/types";
import { venuesClient } from "@/lib/venues/client";
import type { VenueSummary } from "@/lib/venues/types";
import { CreateGameForm } from "./create-game-form";

const replace = vi.fn();
const refresh = vi.fn();
const SPOT = { lat: 40.4, lng: 49.85 };
vi.mock("@/components/map/spot-picker", () => ({ SpotMap: () => "a map" }));
vi.mock("@/components/map/place-map", () => ({ StillMap: () => "a map" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh }) }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/venues/client", () => ({ venuesClient: { list: vi.fn() } }));
vi.mock("@/lib/booking/client", async (orig) => ({
  ...(await orig<typeof import("@/lib/booking/client")>()),
  bookingClient: { createGame: vi.fn() },
}));

const change = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
function fillValid() {
  fireEvent.click(screen.getByRole("button", { name: "Football" }));
  change(/title/i, "Tuesday Pickup");
  change(/^date/i, "2099-06-02");
  change(/start time/i, "19:30");
}
const submit = () => fireEvent.click(screen.getByRole("button", { name: /create game/i }));
const create = () => vi.mocked(bookingClient.createGame);

beforeEach(() => vi.clearAllMocks());

describe("CreateGameForm", () => {
  it("names every missing required field and does not submit", () => {
    render(<CreateGameForm venues={false} />);
    submit();
    for (const msg of ["Choose a sport", "Name your game", "Pick a date", "Pick a start time"]) {
      expect(screen.getByText(msg)).toBeInTheDocument();
    }
    expect(bookingClient.createGame).not.toHaveBeenCalled();
  });
  it("rejects an end time before the start", () => {
    render(<CreateGameForm venues={false} />);
    fillValid();
    change(/end time/i, "18:00");
    submit();
    expect(screen.getByText("End time must be after the start")).toBeInTheDocument();
    expect(bookingClient.createGame).not.toHaveBeenCalled();
  });
  it("rejects an end time equal to the start: games do not cross midnight", () => {
    render(<CreateGameForm venues={false} />);
    fillValid();
    change(/end time/i, "19:30");
    submit();
    expect(screen.getByText("End time must be after the start")).toBeInTheDocument();
    expect(bookingClient.createGame).not.toHaveBeenCalled();
  });
  it("sends Baku time and blank optionals as null, then opens the game", async () => {
    create().mockResolvedValue({ id: "g1", replayed: false });
    render(<CreateGameForm venues={false} />);
    fillValid();
    submit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/app/games/g1"));
    expect(bookingClient.createGame).toHaveBeenCalledWith(
      expect.objectContaining({
        sport: "football",
        title: "Tuesday Pickup",
        startsAt: "2099-06-02T15:30:00.000Z",
        endsAt: null,
        locationText: null,
        skillLevel: null,
        notes: null,
        capacity: 10,
      }),
      expect.any(String),
    );
    expect(toast).toHaveBeenCalledWith({ message: "Game created", variant: "success" });
    // the game takes the form's place in history, then Home and the lists are reloaded
    expect(replace).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(replace.mock.invocationCallOrder[0]).toBeLessThan(refresh.mock.invocationCallOrder[0]!);
  });
  it("sends the optional fields when they are filled", async () => {
    create().mockResolvedValue({ id: "g1", replayed: false });
    render(<CreateGameForm venues={false} />);
    fillValid();
    change(/end time/i, "21:00");
    change(/notes/i, "Bibs provided.");
    fireEvent.click(screen.getByRole("button", { name: "Intermediate" }));
    fireEvent.click(screen.getByRole("button", { name: "Increase Capacity" }));
    submit();
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(create().mock.calls[0]?.[0]).toMatchObject({
      endsAt: "2099-06-02T17:00:00.000Z",
      notes: "Bibs provided.",
      skillLevel: "intermediate",
      capacity: 11,
    });
  });
  it("marks the chosen sport and level as pressed", () => {
    render(<CreateGameForm venues={false} />);
    const all = screen.getByRole("button", { name: "All levels" });
    expect(all).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Advanced" }));
    expect(screen.getByRole("button", { name: "Advanced" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(all).toHaveAttribute("aria-pressed", "false");
  });
  it("meets the server's limits in the form", () => {
    render(<CreateGameForm venues={false} />);
    expect(screen.getByLabelText(/title/i)).toHaveAttribute("maxlength", String(TITLE_MAX));
    expect(screen.getByLabelText(/notes/i)).toHaveAttribute("maxlength", String(NOTES_MAX));
    expect(screen.getByRole("group", { name: "Capacity" })).toBeInTheDocument();
  });
  it("counts a whitespace title as missing", () => {
    render(<CreateGameForm venues={false} />);
    fillValid();
    change(/title/i, "   ");
    submit();
    expect(screen.getByText("Name your game")).toBeInTheDocument();
    expect(bookingClient.createGame).not.toHaveBeenCalled();
  });
  it("focuses the first invalid field and ties each error to its control", () => {
    render(<CreateGameForm venues={false} />);
    submit();
    const football = screen.getByRole("button", { name: "Football" });
    expect(football).toHaveFocus();
    expect(football).toHaveAccessibleDescription("Choose a sport");
    const title = screen.getByLabelText(/title/i);
    expect(title).toHaveAttribute("id", "field-title");
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(title).toHaveAccessibleDescription("Name your game");
    fireEvent.click(football);
    submit();
    expect(title).toHaveFocus();
  });
  it("clears a field's error when that field is edited, and only that one", () => {
    render(<CreateGameForm venues={false} />);
    submit();
    change(/title/i, "T");
    expect(screen.queryByText("Name your game")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).not.toHaveAttribute("aria-invalid");
    expect(screen.getByText("Pick a date")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tennis" }));
    expect(screen.queryByText("Choose a sport")).not.toBeInTheDocument();
  });
  it("marks a date it cannot read as invalid instead of crashing", () => {
    render(<CreateGameForm venues={false} />);
    fillValid();
    change(/^date/i, "20999-06-02"); // a valid HTML date the app cannot convert
    submit();
    expect(screen.getByText("Pick a date")).toBeInTheDocument();
    expect(bookingClient.createGame).not.toHaveBeenCalled();
  });
  it("does not silently drop a half typed end time", () => {
    render(<CreateGameForm venues={false} />);
    fillValid();
    Object.defineProperty(screen.getByLabelText(/end time/i), "validity", {
      value: { badInput: true },
    });
    submit();
    expect(screen.getByText("Finish the end time or clear it")).toBeInTheDocument();
    expect(bookingClient.createGame).not.toHaveBeenCalled();
  });
  it("shows a server field error under its field and keeps the input", async () => {
    create().mockRejectedValue(
      new BookingClientError("START_IN_PAST", 422, "Start time is in the past."),
    );
    render(<CreateGameForm venues={false} />);
    fillValid();
    submit();
    expect(await screen.findByText("Start time is in the past.")).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toHaveValue("Tuesday Pickup");
    await waitFor(() => expect(screen.getByLabelText(/start time/i)).toHaveFocus());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("puts END_BEFORE_START under End time", async () => {
    create().mockRejectedValue(
      new BookingClientError("END_BEFORE_START", 422, "End time must be after the start."),
    );
    render(<CreateGameForm venues={false} />);
    fillValid();
    submit();
    expect(await screen.findByText("End time must be after the start.")).toBeInTheDocument();
    expect(screen.getByLabelText(/end time/i)).toHaveAccessibleDescription(
      "End time must be after the start.",
    );
  });
  it("puts INVALID_INPUT in the top banner", async () => {
    create().mockRejectedValue(
      new BookingClientError("INVALID_INPUT", 400, "Check your details and try again."),
    );
    render(<CreateGameForm venues={false} />);
    fillValid();
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Check your details and try again.");
  });
  // Without an answer from our server the game may or may not have been saved.
  const UNCONFIRMED = "We could not confirm it was saved. It is safe to try again.";
  const REFUSED = "Your game was not saved. Nothing you entered is lost.";
  it.each([
    ["offline", new TypeError("Failed to fetch"), UNCONFIRMED],
    ["a 2xx without our body", new Error("Unexpected response"), UNCONFIRMED],
    ["a server error", new BookingClientError("UNEXPECTED", 500, "boom"), UNCONFIRMED],
    ["a gateway error", new BookingClientError("UNEXPECTED", 504, "boom"), UNCONFIRMED],
    ["a refusal", new BookingClientError("FORBIDDEN", 403, "No."), REFUSED],
  ])("on %s shows the banner, keeps the input and does not refresh", async (_, error, line) => {
    create().mockRejectedValue(error);
    render(<CreateGameForm venues={false} />);
    fillValid();
    submit();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Something went wrong. Try again.");
    expect(alert).toHaveTextContent(line);
    await waitFor(() => expect(alert).toHaveFocus()); // moved by an effect
    expect(screen.getByLabelText(/title/i)).toHaveValue("Tuesday Pickup");
    expect(screen.getByRole("button", { name: /create game/i })).not.toHaveAttribute(
      "aria-disabled",
    );
    expect(replace).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
  it("sends one game for a double tap and stays held through the navigation", async () => {
    let resolve!: (v: { id: string; replayed: boolean }) => void;
    create().mockReturnValue(new Promise((r) => (resolve = r)));
    render(<CreateGameForm venues={false} />);
    fillValid();
    const form = screen.getByRole("button", { name: /create game/i }).closest("form")!;
    act(() => {
      // both before React can re-render
      form.requestSubmit();
      form.requestSubmit();
    });
    const busy = screen.getByRole("button", { name: "Creating" });
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByLabelText(/title/i)).toBeDisabled();
    await act(async () => resolve({ id: "g1", replayed: false }));
    fireEvent.click(busy);
    fireEvent.submit(form);
    expect(bookingClient.createGame).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Creating" })).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toBeDisabled();
  });
  it.each([
    ["signed out", "UNAUTHORIZED", 401, "Sign in to continue."],
    ["refused input", "INVALID_INPUT", 400, "Check your details and try again."],
  ])("stays unconfirmed when the retry after a 500 is %s", async (_, code, status, message) => {
    create()
      .mockRejectedValueOnce(new BookingClientError("UNEXPECTED", 500, "boom"))
      .mockRejectedValueOnce(new BookingClientError(code, status, message));
    render(<CreateGameForm venues={false} />);
    fillValid();
    submit();
    await screen.findByRole("alert");
    await act(async () => submit());
    expect(screen.getByRole("alert")).toHaveTextContent(UNCONFIRMED);
    expect(screen.getByRole("alert")).not.toHaveTextContent(REFUSED);
  });
  it("still puts a field error under its field after an uncertain attempt", async () => {
    create()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockRejectedValueOnce(
        new BookingClientError("START_IN_PAST", 422, "Start time is in the past."),
      );
    render(<CreateGameForm venues={false} />);
    fillValid();
    submit();
    await screen.findByRole("alert");
    await act(async () => submit());
    expect(screen.getByLabelText(/start time/i)).toHaveAccessibleDescription(
      "Start time is in the past.",
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });
  const keys = () => create().mock.calls.map((c) => c[1]);
  it("reuses one key for every retry, and a new form gets its own", async () => {
    create().mockRejectedValue(new TypeError("Failed to fetch"));
    const first = render(<CreateGameForm venues={false} />);
    fillValid();
    submit();
    await screen.findByRole("alert");
    change(/title/i, "Edited");
    await act(async () => submit());
    expect(keys()[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys()[1]).toBe(keys()[0]);
    first.unmount();

    render(<CreateGameForm venues={false} />);
    fillValid();
    await act(async () => submit());
    expect(keys()[2]).not.toBe(keys()[0]);
  });
  it("says a replayed game was already created, and opens it", async () => {
    create().mockResolvedValue({ id: "g1", replayed: true });
    render(<CreateGameForm venues={false} />);
    fillValid();
    submit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/app/games/g1"));
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith({
      message: "This game was already created",
      variant: "info",
    });
  });
  it("clears a start error when the date is edited", () => {
    render(<CreateGameForm venues={false} />);
    submit();
    change(/^date/i, "2099-06-02");
    expect(screen.queryByText("Pick a start time")).not.toBeInTheDocument();
    expect(screen.getByText("Name your game")).toBeInTheDocument();
  });
  it("clears an end error when the start is edited", () => {
    render(<CreateGameForm venues={false} />);
    fillValid();
    change(/end time/i, "18:00");
    submit();
    change(/start time/i, "17:00");
    expect(screen.queryByText("End time must be after the start")).not.toBeInTheDocument();
  });
  it("clears the half typed end error once the field is left empty and whole", () => {
    render(<CreateGameForm venues={false} />);
    fillValid();
    const end = screen.getByLabelText(/end time/i);
    const validity = { badInput: true };
    Object.defineProperty(end, "validity", { value: validity });
    submit();
    fireEvent.blur(end); // still half typed
    expect(screen.getByText("Finish the end time or clear it")).toBeInTheDocument();
    validity.badInput = false; // cleared: React sees no change, the value stayed empty
    fireEvent.blur(end);
    expect(screen.queryByText("Finish the end time or clear it")).not.toBeInTheDocument();
  });
  it("keeps other end errors on blur", () => {
    render(<CreateGameForm venues={false} />);
    fillValid();
    change(/end time/i, "18:00");
    submit();
    fireEvent.blur(screen.getByLabelText(/end time/i));
    expect(screen.getByText("End time must be after the start")).toBeInTheDocument();
  });
  it("tells assistive tech that a sport is required", () => {
    render(<CreateGameForm venues={false} />);
    expect(screen.getByRole("group", { name: /^Sport\s*required$/ })).toBeInTheDocument();
  });
});

// Choosing a place is tested with its field; here is what the form does with it.
describe("CreateGameForm's location", () => {
  const BAKU = { key: "baku", name: "Baku", center: { lat: 40.4093, lng: 49.8671 } };
  const GANJA = { key: "ganja", name: "Ganja", center: null };
  const SAHIL: VenueSummary = {
    id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
    name: "Sahil Park",
    sports: ["football"],
    city: { key: "baku", name: "Baku" },
    address: "12 Shore Street, Sabail",
    price: null,
    photo: null,
    point: null,
  };
  const YARD = {
    name: "School yard",
    city: "ganja",
    point: SPOT,
    googlePlace: { id: "g1", ownSpot: false },
  };
  const NOWHERE = { venueId: null, locationText: null, city: null, point: null, googlePlace: null };
  const AGAIN: GameFields = {
    sport: "football",
    title: "Tuesday Pickup",
    date: "2099-06-02",
    start: "19:30",
    end: "",
    capacity: 10,
    place: YARD,
    skillLevel: null,
    notes: "",
  };
  const sent = () => create().mock.calls[0]![0];
  const gone = "That venue was removed. Pick another or type a place.";
  const button = (name: string | RegExp) => screen.getByRole("button", { name });
  const openLocation = () =>
    act(async () => fireEvent.click(button(/add a location|change location/i)));
  beforeEach(() => {
    // jsdom has no showModal
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    vi.mocked(venuesClient.list).mockResolvedValue({ items: [SAHIL], nextCursor: null });
    create().mockResolvedValue({ id: "g1", replayed: false });
  });

  it("is optional, and adds nothing to the form until it is chosen", async () => {
    render(<CreateGameForm venues={false} cities={[BAKU, GANJA]} homeCity="ganja" />);
    expect(screen.queryByRole("combobox")).toBeNull();
    fillValid();
    await act(async () => submit());
    expect(sent()).toMatchObject(NOWHERE);
  });
  it("sends a picked venue, and nothing else about the place", async () => {
    render(<CreateGameForm venues />);
    fillValid();
    await openLocation();
    fireEvent.click(button(/Sahil Park/));
    await act(async () => submit());
    expect(sent()).toMatchObject({ ...NOWHERE, venueId: SAHIL.id });
  });
  it("sends a place of the organizer's own with all that is known of it", async () => {
    render(<CreateGameForm venues cities={[BAKU, GANJA]} fields={AGAIN} />);
    await act(async () => submit());
    const { name, ...rest } = YARD;
    expect(sent()).toMatchObject({ venueId: null, locationText: name, ...rest });
  });
  it("starts a new place in the home city, which can be left empty", async () => {
    render(<CreateGameForm venues={false} cities={[BAKU, GANJA]} homeCity="ganja" />);
    fillValid();
    await openLocation();
    change(/name of the place/i, "School yard");
    fireEvent.click(button(/Use "School yard"/));
    expect(screen.getByRole("combobox", { name: /^City/ })).toHaveValue("ganja");
    change(/^city/i, "");
    fireEvent.click(button("Use this place"));
    await act(async () => submit());
    expect(sent()).toMatchObject({ ...NOWHERE, locationText: "School yard" });
  });
  it("sends nothing once the place is removed", async () => {
    render(<CreateGameForm venues initialVenue={SAHIL} />);
    fillValid();
    fireEvent.click(button("Remove location"));
    await act(async () => submit());
    expect(sent()).toMatchObject(NOWHERE);
  });
  it("starts with the venue it was opened for", async () => {
    render(<CreateGameForm venues initialVenue={SAHIL} />);
    expect(screen.getByText("12 Shore Street, Sabail, Baku")).toBeInTheDocument();
    fillValid();
    await act(async () => submit());
    expect(sent()).toMatchObject({ venueId: SAHIL.id });
  });
  it("says when the venue it was opened for was removed", () => {
    render(<CreateGameForm venues venueGone />);
    expect(screen.getByText(gone)).toBeInTheDocument();
    expect(button(/add a location/i)).toHaveAccessibleDescription(gone);
  });
  it("on VENUE_GONE clears the venue, says why on the field and keeps the rest", async () => {
    create().mockRejectedValue(new BookingClientError("VENUE_GONE", 409, gone));
    render(<CreateGameForm venues initialVenue={SAHIL} />);
    fillValid();
    change(/notes/i, "Bibs provided.");
    await act(async () => submit());
    expect(screen.getByText(gone)).toBeInTheDocument();
    expect(screen.queryByText("Sahil Park")).toBeNull();
    expect(button(/add a location/i)).toHaveFocus();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByLabelText(/title/i)).toHaveValue("Tuesday Pickup");
    expect(screen.getByLabelText(/notes/i)).toHaveValue("Bibs provided.");
    expect(button("Football")).toHaveAttribute("aria-pressed", "true");
    // picking again takes the message away
    await openLocation();
    fireEvent.click(button(/Sahil Park/));
    expect(screen.queryByText(gone)).toBeNull();
  });
});
