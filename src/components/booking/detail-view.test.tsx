// src/components/booking/detail-view.test.tsx
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Suspense, use, useState } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { BookingClientError, bookingClient } from "@/lib/booking/client";
import type { GameDetail, Viewer } from "@/lib/booking/types";
import { safetyClient } from "@/lib/safety/client";
import { ConfirmSheet } from "./confirm-sheet";
import { DetailView } from "./detail-view";

const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/app/games/g1" }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/booking/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/booking/client")>()),
  bookingClient: {
    requestSpot: vi.fn(),
    act: vi.fn(),
    cancelGame: vi.fn(),
    setSportSkill: vi.fn(),
    seeChange: vi.fn(),
  },
}));

vi.mock("@/lib/safety/client", () => ({
  safetyClient: { report: vi.fn(), block: vi.fn(), unblock: vi.fn() },
}));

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
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(bookingClient.requestSpot).mockResolvedValue(SENT);
});

const NOW = "2026-05-01T08:00:00.000Z";
const SENT = { id: "p1", status: "requested" as const, waitlistPosition: null };
const viewer = (over: Partial<Viewer> = {}): Viewer => ({
  role: "player",
  participationId: "p1",
  status: null,
  cancelledBy: null,
  change: null,
  ...over,
});
const game = (over: Partial<GameDetail> = {}): GameDetail => ({
  id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
  sport: "football",
  title: "Tuesday Pickup",
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: "Sahil Park",
  venue: null,
  city: null,
  point: null,
  googlePlace: null,
  skillLevel: "intermediate",
  capacity: 14,
  confirmedCount: 8,
  spotsLeft: 6,
  status: "open",
  started: false,
  organizer: { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
  going: [],
  viewer: viewer(),
  pendingCount: null,
  notes: null,
  roster: [{ id: "o", name: "Elvin", picture: "/avatars/any-1.svg" }],
  viewerLevel: null,
  waitlist: null,
  ...over,
});
const organizing = (over: Partial<GameDetail> = {}) =>
  game({ viewer: viewer({ role: "organizer", status: "approved" }), pendingCount: 3, ...over });

const button = (name: RegExp) => screen.getByRole("button", { name });
const sheet = () => within(screen.getByRole("dialog"));
const inSheet = (name: RegExp) => sheet().getByRole("button", { name });
const deferred = () => {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((ok, no) => {
    resolve = ok;
    reject = no;
  });
  return { promise, resolve, reject };
};
const OFFLINE = new TypeError("Failed to fetch");
const GENERIC = { message: "Something went wrong. Try again.", variant: "error" };
const SERVER = new BookingClientError("UNEXPECTED", 500, "Something went wrong. Try again.");
// Send holds itself for a moment after the level step (a double tap on Skip).
const armed = () =>
  waitFor(() => expect(inSheet(/send request/i)).not.toHaveAttribute("aria-disabled", "true"));

describe("DetailView actions", () => {
  it.each([
    [game(), /request spot/i],
    [game({ viewer: viewer({ status: "requested" }) }), /cancel request/i],
    [game({ viewer: viewer({ status: "approved" }) }), /leave game/i],
    [game({ viewer: viewer({ status: "cancelled", cancelledBy: "player" }) }), /request spot/i],
    [
      game({ viewer: viewer({ role: "organizer", status: "approved" }), pendingCount: 3 }),
      /cancel game/i,
    ],
  ])("shows the right button (%#)", (g, name) => {
    render(<DetailView now={NOW} game={g} />);
    expect(screen.getByRole("button", { name })).toBeEnabled();
  });
  it("offers Play again to the organizer once a game has started or was cancelled", () => {
    const hosted = { viewer: viewer({ role: "organizer" }) };
    const again = () => screen.queryByRole("link", { name: /^Play again/ });
    const { rerender } = render(<DetailView now={NOW} game={game(hosted)} />);
    expect(again()).toBeNull();
    const to = `/app/games/new?again=${game().id}`;
    rerender(<DetailView now={NOW} game={game({ ...hosted, started: true })} />);
    expect(again()).toHaveAttribute("href", to);
    rerender(<DetailView now={NOW} game={game({ ...hosted, status: "cancelled" })} />);
    expect(again()).toHaveAttribute("href", to);
    rerender(<DetailView now={NOW} game={game({ started: true })} />); // a player's
    expect(again()).toBeNull();
  });
  it("lets the organizer edit a game until it starts or is cancelled", () => {
    const edit = () => screen.queryByRole("link", { name: "Edit game" });
    const { rerender } = render(<DetailView now={NOW} game={organizing()} />);
    expect(edit()).toHaveAttribute("href", `/app/games/${game().id}/edit`);
    for (const over of [{ started: true }, { status: "cancelled" as const }]) {
      rerender(<DetailView now={NOW} game={organizing(over)} />);
      expect(edit()).toBeNull();
    }
    rerender(<DetailView now={NOW} game={game()} />); // a player's
    expect(edit()).toBeNull();
  });
  it("shows read only banners", () => {
    const { rerender } = render(<DetailView now={NOW} game={game({ started: true })} />);
    expect(screen.getByText("This game has started")).toBeInTheDocument();
    // nothing reads as still open
    expect(screen.queryByText("Open")).toBeNull();
    expect(screen.queryByText(/spots left/)).toBeNull();
    rerender(<DetailView now="2026-07-01T08:00:00.000Z" game={game({ started: true })} />);
    expect(screen.getByText("This game is over")).toBeInTheDocument();
    rerender(
      <DetailView
        now={NOW}
        game={game({ viewer: viewer({ status: "cancelled", cancelledBy: "organizer" }) })}
      />,
    );
    expect(screen.getByText("Elvin removed you from this game.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /request spot/i })).toBeNull();
  });
  it("shows declined, game cancelled and the organizer's read only banners", () => {
    const { rerender } = render(
      <DetailView now={NOW} game={game({ viewer: viewer({ status: "declined" }) })} />,
    );
    expect(screen.getByText("Elvin declined your request.")).toBeInTheDocument();
    rerender(<DetailView now={NOW} game={game({ status: "cancelled" })} />);
    expect(screen.getByText("This game was cancelled")).toBeInTheDocument();
    expect(screen.getByText("This game is not happening.")).toBeInTheDocument();
    rerender(<DetailView now={NOW} game={organizing({ status: "cancelled" })} />);
    expect(screen.getByText("You cancelled this game")).toBeInTheDocument();
    expect(screen.getByText("Requests are closed.")).toBeInTheDocument();
    rerender(<DetailView now={NOW} game={organizing({ started: true })} />);
    expect(screen.getByText("Requests and changes are closed.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel game/i })).toBeNull();
  });
});

describe("DetailView content", () => {
  it("says what is unset and shows notes only when there are some", () => {
    const { rerender } = render(
      <DetailView now={NOW} game={game({ locationText: null, skillLevel: null })} />,
    );
    expect(screen.getByText("Location not set")).toBeInTheDocument();
    expect(screen.getByText(/No end time/)).toBeInTheDocument();
    expect(screen.getByText("All levels")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "About this game" })).toBeNull();
    rerender(<DetailView now={NOW} game={game({ notes: "Bring both shirts." })} />);
    expect(screen.getByRole("heading", { name: "About this game" })).toBeInTheDocument();
    expect(screen.getByText("Bring both shirts.")).toBeInTheDocument();
  });
  it("links a game at a listed venue to the venue page", () => {
    const venue = {
      id: "v1",
      name: "Sahil Park",
      address: "12 Shore Street, Sabail",
      city: { key: "baku", name: "Baku" },
    };
    render(<DetailView now={NOW} game={game({ venue })} />);
    const link = screen.getByRole("link", { name: /Sahil Park/ });
    expect(link).toHaveAttribute("href", "/app/venues/v1");
    expect(link).toHaveAccessibleName("Sahil Park 12 Shore Street, Sabail, Baku");
  });
  it("shows a typed or saved place as plain text", () => {
    render(<DetailView now={NOW} game={game({ locationText: "School yard" })} />);
    expect(screen.getByText("School yard")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /School yard/ })).toBeNull();
  });
  it("says the city of a typed or saved place", () => {
    const city = { key: "ganja", name: "Ganja" };
    render(<DetailView now={NOW} game={game({ locationText: "School yard", city })} />);
    expect(screen.getByText("Ganja")).toBeInTheDocument();
  });
  it("shows the organizer card to players only", () => {
    const { rerender } = render(<DetailView now={NOW} game={game()} />);
    expect(screen.getByRole("heading", { name: "Organizer" })).toBeInTheDocument();
    rerender(<DetailView now={NOW} game={organizing()} />);
    expect(screen.queryByRole("heading", { name: "Organizer" })).toBeNull();
  });
  it("lists seven players, counts the rest and fills up to eight slots", () => {
    const roster = Array.from({ length: 9 }, (_, i) => ({
      id: `u${i}`,
      name: `Player${i}`,
      picture: "/avatars/any-1.svg",
    }));
    const { rerender } = render(
      <DetailView now={NOW} game={game({ roster, confirmedCount: 9 })} />,
    );
    expect(screen.getByText("Player6")).toBeInTheDocument();
    expect(screen.queryByText("Player7")).toBeNull();
    expect(screen.getByText("+2")).toBeInTheDocument();
    expect(screen.queryByText("Open", { selector: ".v1-person-nm" })).toBeNull();
    rerender(
      <DetailView now={NOW} game={game({ capacity: 4, confirmedCount: 1, spotsLeft: 3 })} />,
    );
    expect(screen.getAllByText("Open", { selector: ".v1-person-nm" })).toHaveLength(3);
  });
  it("names who asked, and says when approving has to wait", () => {
    const names = ["Farid", "Orxan", "Leyla"];
    const { rerender } = render(<DetailView now={NOW} game={organizing()} pendingNames={names} />);
    expect(screen.getByText("Farid, Orxan and Leyla asked to play")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /pending requests/i })).toHaveAttribute(
      "href",
      `/app/games/${game().id}/requests`,
    );
    rerender(
      <DetailView
        now={NOW}
        game={organizing({ status: "full", spotsLeft: 0, pendingCount: 2 })}
        pendingNames={["Farid", "Orxan"]}
      />,
    );
    expect(
      screen.getByText("Farid and Orxan asked to play. You can approve them when a spot opens."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Waitlist/ })).toBeInTheDocument();
    rerender(
      <DetailView
        now={NOW}
        game={organizing({ pendingCount: 5 })}
        pendingNames={[...names, "A"]}
      />,
    );
    expect(screen.getByText("Farid, Orxan, Leyla and 2 more asked to play")).toBeInTheDocument();
  });
  it("keeps Manage requests reachable while there is a player to remove", () => {
    const { rerender } = render(
      <DetailView now={NOW} game={organizing({ pendingCount: 0, confirmedCount: 1 })} />,
    );
    expect(screen.queryByRole("link", { name: /pending requests/i })).toBeNull();
    expect(screen.getByText(/No requests yet/)).toBeInTheDocument();
    rerender(<DetailView now={NOW} game={organizing({ pendingCount: 0, confirmedCount: 2 })} />);
    expect(screen.getByRole("link", { name: /pending requests/i })).toBeInTheDocument();
    expect(screen.getByText("No pending requests.")).toBeInTheDocument();
  });
});

describe("the way there", () => {
  const SPOT = { lat: 40.4, lng: 49.85 };
  const way = () => screen.queryByRole("button", { name: /^(Directions|Find on a map)$/ });
  beforeEach(() => {
    // jsdom has none, so the small map never loads here
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
  });

  it("is a map and directions for an exact spot", () => {
    render(<DetailView now={NOW} game={game({ locationText: "School yard", point: SPOT })} />);
    expect(screen.getByRole("button", { name: "Open the map of School yard" })).toBeInTheDocument();
    expect(way()).toHaveTextContent("Directions");
  });
  it("is a search for the words without one, and nothing without a place", () => {
    const { rerender } = render(<DetailView now={NOW} game={game({ locationText: "Yard" })} />);
    expect(way()).toHaveTextContent("Find on a map");
    rerender(<DetailView now={NOW} game={game({ locationText: null })} />);
    expect(way()).toBeNull();
  });
  it("is gone when the game is cancelled", () => {
    const off = game({ locationText: "School yard", point: SPOT, status: "cancelled" });
    render(<DetailView now={NOW} game={off} />);
    expect(way()).toBeNull();
    expect(screen.queryByRole("button", { name: /^Open the map/ })).toBeNull();
  });
});

describe("request flow", () => {
  it("asks for a level first, saves it, then sends the request", async () => {
    render(<DetailView now={NOW} game={game()} />);
    fireEvent.click(button(/request spot/i));
    expect(sheet().getByText("Set your football level")).toBeInTheDocument();
    expect(
      sheet().getByText("It helps Elvin balance the game. It never blocks your request."),
    ).toBeInTheDocument();
    expect(sheet().getAllByRole("radio")).toHaveLength(5);
    expect(inSheet(/continue/i)).toBeDisabled();
    fireEvent.click(sheet().getByRole("radio", { name: /advanced/i }));
    fireEvent.click(inSheet(/continue/i));
    await armed();
    expect(bookingClient.setSportSkill).toHaveBeenCalledWith("football", "advanced");
    expect(sheet().getByText("Advanced")).toBeInTheDocument();
    expect(sheet().getByText("6 spots left")).toBeInTheDocument();
    fireEvent.click(inSheet(/send request/i));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bookingClient.requestSpot).toHaveBeenCalledWith(game().id, "");
    expect(toast).toHaveBeenCalledWith({ message: "Request sent", variant: "info" });
    expect(router.refresh).toHaveBeenCalled();
  });
  it("goes straight to the confirm step when the level is known", () => {
    render(<DetailView now={NOW} game={game({ viewerLevel: "amateur", spotsLeft: 1 })} />);
    fireEvent.click(button(/request spot/i));
    expect(sheet().getByText("Request a spot")).toBeInTheDocument();
    expect(sheet().getByText("Amateur")).toBeInTheDocument();
    expect(sheet().getByText("1 spot left")).toBeInTheDocument();
    expect(sheet().queryByRole("radio")).toBeNull();
  });
  it("lets the player skip the level", () => {
    render(<DetailView now={NOW} game={game()} />);
    fireEvent.click(button(/request spot/i));
    fireEvent.click(inSheet(/skip for now/i));
    expect(sheet().getByText("Not set")).toBeInTheDocument();
    expect(bookingClient.setSportSkill).not.toHaveBeenCalled();
  });
  it.each([
    ["offline", OFFLINE, 0],
    ["refused by the server", SERVER, 1],
  ])("says inside the sheet that the level was not saved, %s", async (_, error, refreshes) => {
    vi.mocked(bookingClient.setSportSkill).mockRejectedValue(error);
    render(<DetailView now={NOW} game={game()} />);
    fireEvent.click(button(/request spot/i));
    fireEvent.click(sheet().getByRole("radio", { name: /beginner/i }));
    fireEvent.click(inSheet(/continue/i));
    await armed();
    expect(sheet().getByRole("alert")).toHaveTextContent(
      /Your level was not saved\.\s*You can still send your request\./,
    );
    expect(sheet().getByText("Not set")).toBeInTheDocument();
    expect(toast).not.toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalledTimes(refreshes);
    fireEvent.click(inSheet(/send request/i));
    expect(bookingClient.requestSpot).toHaveBeenCalled();
  });
  it("ignores a level save that lands after the sheet was closed", async () => {
    const save = deferred();
    vi.mocked(bookingClient.setSportSkill).mockReturnValue(save.promise);
    render(<DetailView now={NOW} game={game()} />);
    fireEvent.click(button(/request spot/i));
    fireEvent.click(sheet().getByRole("radio", { name: /beginner/i }));
    fireEvent.click(inSheet(/continue/i));
    fireEvent.click(inSheet(/close/i));
    await act(async () => save.reject(SERVER));
    fireEvent.click(button(/request spot/i));
    expect(sheet().getByText("Set your football level")).toBeInTheDocument();
    expect(sheet().getByRole("radio", { name: /beginner/i })).not.toBeChecked();
    expect(sheet().queryByRole("alert")).toBeNull();
  });
  it("does not let a double tap on Skip send, and moves focus to the new step", async () => {
    render(<DetailView now={NOW} game={game()} />);
    fireEvent.click(button(/request spot/i));
    fireEvent.click(inSheet(/skip for now/i));
    fireEvent.click(inSheet(/send request/i));
    expect(bookingClient.requestSpot).not.toHaveBeenCalled();
    expect(sheet().getByRole("group", { name: "Request summary" })).toHaveFocus();
    await armed();
    fireEvent.click(inSheet(/send request/i));
    expect(bookingClient.requestSpot).toHaveBeenCalledTimes(1);
  });
  it("sends the note, and keeps it for another try when the request fails", async () => {
    vi.mocked(bookingClient.requestSpot).mockRejectedValueOnce(OFFLINE);
    render(<DetailView now={NOW} game={game({ viewerLevel: "amateur" })} />);
    const note = () => sheet().getByLabelText(/note for elvin/i);
    fireEvent.click(button(/request spot/i));
    expect(note()).toHaveAttribute("maxLength", "200");
    fireEvent.change(note(), { target: { value: "I play in goal" } });
    expect(sheet().getByText("14 / 200")).toBeInTheDocument();
    fireEvent.click(inSheet(/send request/i));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(button(/request spot/i));
    expect(note()).toHaveValue("I play in goal");
    fireEvent.click(inSheet(/send request/i));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bookingClient.requestSpot).toHaveBeenLastCalledWith(game().id, "I play in goal");
    // sent, so the next request starts empty, once the refresh lets go of the button
    await waitFor(() => expect(button(/request spot/i)).toBeEnabled());
    fireEvent.click(button(/request spot/i));
    expect(note()).toHaveValue("");
  });
  it("names the sport in a sentence", () => {
    render(<DetailView now={NOW} game={game({ sport: "gym" })} />);
    fireEvent.click(button(/request spot/i));
    expect(sheet().getByText("Set your gym level")).toBeInTheDocument();
  });
  it("cannot save or send twice while in flight", async () => {
    const save = deferred();
    const send = deferred();
    vi.mocked(bookingClient.setSportSkill).mockReturnValue(save.promise);
    vi.mocked(bookingClient.requestSpot).mockReturnValue(send.promise as never);
    render(<DetailView now={NOW} game={game()} />);
    fireEvent.click(button(/request spot/i));
    fireEvent.click(sheet().getByRole("radio", { name: /beginner/i }));
    fireEvent.click(inSheet(/continue/i));
    expect(inSheet(/continue/i)).toBeDisabled();
    expect(inSheet(/skip for now/i)).toBeDisabled();
    save.resolve();
    await armed();
    fireEvent.click(inSheet(/send request/i));
    fireEvent.click(inSheet(/send request/i));
    expect(inSheet(/send request/i)).toBeDisabled();
    expect(bookingClient.requestSpot).toHaveBeenCalledTimes(1);
    send.resolve();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
  it.each([
    [new BookingClientError("GAME_FULL", 409, "This game is full."), "This game is full.", 1],
    [OFFLINE, "Something went wrong. Try again.", 0],
  ])("toasts a failed send and allows another try (%#)", async (error, message, refreshes) => {
    vi.mocked(bookingClient.requestSpot).mockRejectedValue(error);
    render(<DetailView now={NOW} game={game({ viewerLevel: "amateur" })} />);
    fireEvent.click(button(/request spot/i));
    fireEvent.click(inSheet(/send request/i));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(toast).toHaveBeenCalledWith({ message, variant: "error" });
    expect(router.refresh).toHaveBeenCalledTimes(refreshes);
    // the action stays held until the refresh transition ends
    await waitFor(() => expect(button(/request spot/i)).toBeEnabled());
    fireEvent.click(button(/request spot/i));
    expect(inSheet(/send request/i)).toBeEnabled();
  });
});

// The page data arrives later than router.refresh() returns: a suspending update made
// inside a transition keeps the old screen up, as the app router does.
let landRefresh: () => void;
function SlowRefresh({ game: g }: { game: GameDetail }) {
  const [data, setData] = useState<Promise<void> | null>(null);
  router.refresh.mockImplementation(() =>
    setData(new Promise<void>((resolve) => (landRefresh = resolve))),
  );
  return (
    <Suspense>
      <Arrival data={data} />
      <DetailView now={NOW} game={g} />
    </Suspense>
  );
}
function Arrival({ data }: { data: Promise<void> | null }) {
  if (data) use(data);
  return null;
}

describe("after a write", () => {
  it("holds the old action until the refreshed page lands", async () => {
    render(<SlowRefresh game={game({ viewerLevel: "amateur" })} />);
    fireEvent.click(button(/request spot/i));
    await act(async () => {
      fireEvent.click(inSheet(/send request/i));
    });
    expect(button(/request spot/i)).toBeDisabled();
    await act(async () => landRefresh());
    expect(button(/request spot/i)).toBeEnabled();
  });
  it("holds it after a confirmed action too", async () => {
    render(<SlowRefresh game={game({ viewer: viewer({ status: "approved" }) })} />);
    fireEvent.click(button(/leave game/i));
    await act(async () => {
      fireEvent.click(inSheet(/leave game/i));
    });
    expect(button(/leave game/i)).toBeDisabled();
    await act(async () => landRefresh());
    expect(button(/leave game/i)).toBeEnabled();
  });
  it("never reopens a sheet by itself once the state has moved on", () => {
    const pending = game({ viewer: viewer({ status: "requested" }) });
    const { rerender } = render(<DetailView now={NOW} game={pending} />);
    fireEvent.click(button(/cancel request/i));
    rerender(<DetailView now={NOW} game={game({ viewer: viewer({ status: "approved" }) })} />);
    rerender(<DetailView now={NOW} game={pending} />);
    expect(screen.queryByRole("dialog")).toBeNull();

    rerender(<DetailView now={NOW} game={game()} />);
    fireEvent.click(button(/request spot/i));
    rerender(<DetailView now={NOW} game={game({ started: true })} />);
    rerender(<DetailView now={NOW} game={game()} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("shows no spots left to take on a cancelled game", () => {
    render(<DetailView now={NOW} game={game({ status: "cancelled" })} />);
    expect(screen.queryByText(/spots left/)).toBeNull();
    expect(screen.getByText("8/14 players")).toBeInTheDocument();
  });
});

describe("confirm sheets", () => {
  it.each([
    [
      "Cancel your request?",
      "Elvin will no longer see it. You can request again later.",
      game({ viewer: viewer({ status: "requested" }) }),
      /cancel request/i,
      { message: "Request cancelled", variant: "warning" },
    ],
    [
      "Leave this game?",
      "Your spot opens up for someone else. You can request again later.",
      game({ viewer: viewer({ status: "approved" }) }),
      /leave game/i,
      { message: "You left the game", variant: "warning" },
    ],
  ])("%s", async (title, sub, g, name, done) => {
    render(<DetailView now={NOW} game={g} />);
    fireEvent.click(button(name));
    expect(sheet().getByText(title)).toBeInTheDocument();
    expect(sheet().getByText(sub)).toBeInTheDocument();
    expect(bookingClient.act).not.toHaveBeenCalled();
    fireEvent.click(inSheet(name));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bookingClient.act).toHaveBeenCalledWith("p1", "cancel");
    expect(toast).toHaveBeenCalledWith(done);
    expect(router.refresh).toHaveBeenCalled();
  });
  it("cancels the game once, with both buttons held while it runs", async () => {
    const write = deferred();
    vi.mocked(bookingClient.cancelGame).mockReturnValue(write.promise);
    render(<DetailView now={NOW} game={organizing()} />);
    fireEvent.click(button(/cancel game/i));
    expect(sheet().getByText("Cancel this game?")).toBeInTheDocument();
    fireEvent.click(inSheet(/cancel game/i));
    fireEvent.click(inSheet(/cancel game/i));
    expect(inSheet(/cancel game/i)).toBeDisabled();
    expect(inSheet(/keep game/i)).toBeDisabled();
    expect(bookingClient.cancelGame).toHaveBeenCalledTimes(1);
    write.resolve();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bookingClient.cancelGame).toHaveBeenCalledWith(game().id);
    expect(toast).toHaveBeenCalledWith({ message: "Game cancelled", variant: "error" });
  });
  it("keeps the game when the keep button is used", () => {
    render(<DetailView now={NOW} game={organizing()} />);
    fireEvent.click(button(/cancel game/i));
    fireEvent.click(inSheet(/keep game/i));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(bookingClient.cancelGame).not.toHaveBeenCalled();
  });
  it("toasts an offline failure, stays put and re-enables", async () => {
    vi.mocked(bookingClient.act).mockRejectedValue(new TypeError("Failed to fetch"));
    render(<DetailView now={NOW} game={game({ viewer: viewer({ status: "approved" }) })} />);
    fireEvent.click(button(/leave game/i));
    fireEvent.click(inSheet(/leave game/i));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(toast).toHaveBeenCalledWith(GENERIC);
    expect(router.refresh).not.toHaveBeenCalled();
    fireEvent.click(button(/leave game/i));
    expect(inSheet(/leave game/i)).toBeEnabled();
  });
  it("names the player being removed", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmSheet kind="remove" open onClose={vi.fn()} onConfirm={onConfirm} subject="Rəşad" />,
    );
    expect(sheet().getByText("Remove Rəşad from this game?")).toBeInTheDocument();
    expect(sheet().getByText("Rəşad loses the spot and cannot request again.")).toBeInTheDocument();
    fireEvent.click(inSheet(/remove player/i));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

// Holds the old state until the refresh lands, then shows the new one.
function RefreshTo({ before, after }: { before: GameDetail; after: GameDetail }) {
  const [data, setData] = useState<Promise<GameDetail> | null>(null);
  router.refresh.mockImplementation(() =>
    setData(new Promise((resolve) => (landRefresh = () => resolve(after)))),
  );
  return (
    <Suspense>
      <Arrived data={data} before={before} />
    </Suspense>
  );
}
function Arrived({ data, before }: { data: Promise<GameDetail> | null; before: GameDetail }) {
  return <DetailView now={NOW} game={data ? use(data) : before} />;
}

describe("focus after a write", () => {
  const as = (over: Partial<Viewer>) => game({ viewer: viewer(over) });
  const organizing = viewer({ role: "organizer", status: "approved" });
  const full = game({ status: "full", spotsLeft: 0, confirmedCount: 14 });
  const action = () => document.querySelector<HTMLElement>(".v1-action")!;
  async function press(name: string | RegExp, find = screen.getByRole) {
    const el = find("button", { name });
    el.focus();
    await act(async () => fireEvent.click(el));
  }
  // A browser drops focus to the body once the running button is disabled; jsdom
  // keeps it, so the write does it here.
  const write = (error?: Error | null) => async () => {
    (document.activeElement as HTMLElement).blur();
    if (error) throw error;
    return SENT as never;
  };
  async function landsOnAction(text: string) {
    await act(async () => landRefresh());
    expect(action()).toHaveFocus();
    expect(action()).toHaveTextContent(text);
  }

  it.each([
    [
      "Cancel request",
      as({ status: "requested" }),
      as({ status: "cancelled", cancelledBy: "player" }),
      "You cancelled your request.",
    ],
    [
      "Leave game",
      as({ status: "approved" }),
      as({ status: "cancelled", cancelledBy: "player" }),
      "You cancelled your request.",
    ],
    [
      "Cancel game",
      game({ viewer: organizing }),
      game({ viewer: organizing, status: "cancelled" }),
      "You cancelled this game",
    ],
  ])("lands on the new status after %s", async (name, before, after, text) => {
    vi.mocked(bookingClient.act).mockImplementation(write());
    vi.mocked(bookingClient.cancelGame).mockImplementation(write());
    render(<RefreshTo before={before} after={after} />);
    await press(name);
    await press(name, within(screen.getByRole("dialog")).getByRole);
    await landsOnAction(text);
  });
  it.each([
    ["a sent request", null, as({ status: "requested" }), "Waiting for"],
    [
      "a refused request",
      new BookingClientError("GAME_FULL", 409, "This game is full."),
      full,
      "This game is full",
    ],
  ])("lands on the new status after %s", async (_, error, after, text) => {
    vi.mocked(bookingClient.requestSpot).mockImplementation(write(error));
    render(<RefreshTo before={game({ viewerLevel: "amateur" })} after={after} />);
    await press("Request spot");
    await press(/send request/i);
    await landsOnAction(text);
  });
});

describe("ConfirmSheet while running", () => {
  it("shows the spinner on the confirm button only", async () => {
    const write = new Promise<void>(() => {});
    render(<ConfirmSheet kind="leave" open onClose={vi.fn()} onConfirm={() => write} />);
    const leave = screen.getByRole("button", { name: "Leave game" });
    expect(leave.querySelector(".v1-spin")).toBeNull();
    await act(async () => fireEvent.click(leave));
    expect(leave.querySelector(".v1-spin")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Stay in" }).querySelector(".v1-spin")).toBeNull();
  });
});

describe("action area name", () => {
  const organizing = viewer({ role: "organizer", status: "approved" });
  const action = () => document.querySelector<HTMLElement>(".v1-action")!;

  it.each([
    ["a pending request", game({ viewer: viewer({ status: "requested" }) }), /Waiting for Elvin/],
    ["a full game", game({ status: "full", spotsLeft: 0 }), /^This game is full$/],
    ["a cancelled game", game({ status: "cancelled" }), /This game was cancelled/],
  ])("is the status text of %s, without the buttons", (_, g, name) => {
    render(<DetailView now={NOW} game={g} />);
    expect(action()).toHaveAccessibleName(name);
    expect(action()).not.toHaveAccessibleName(/request spot|cancel request/i);
  });
  it.each([
    ["Your spot", game()],
    ["This game", game({ viewer: organizing })],
  ])("is %s when there is no status text", (name, g) => {
    render(<DetailView now={NOW} game={g} />);
    expect(action()).toHaveAccessibleName(name);
  });
});

describe("sharing", () => {
  it("offers a player the button, and the organizer the row too", () => {
    const { unmount } = render(<DetailView game={game()} now={NOW} />);
    expect(button(/^Share game$/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Invite players/ })).toBeNull();
    unmount();
    render(<DetailView game={organizing()} now={NOW} />);
    expect(button(/^Share game$/)).toBeInTheDocument();
    expect(button(/Invite players/)).toBeInTheDocument();
  });

  it.each([{ status: "full" }, { status: "cancelled" }, { started: true }] as const)(
    "offers nothing when nobody can join: %j",
    (over) => {
      render(<DetailView game={organizing(over)} now={NOW} />);
      expect(screen.queryByRole("button", { name: /Share game|Invite players/ })).toBeNull();
    },
  );
});

describe("the waitlist of a full game", () => {
  const full = (over: Partial<GameDetail> = {}) =>
    game({
      status: "full",
      spotsLeft: 0,
      confirmedCount: 14,
      viewerLevel: "amateur",
      waitlist: { count: 2, position: null },
      ...over,
    });

  it("can be joined, and says who decides", async () => {
    vi.mocked(bookingClient.requestSpot).mockResolvedValue({ ...SENT, waitlistPosition: 3 });
    render(<DetailView now={NOW} game={full()} />);
    expect(screen.getByText("This game is full · 2 on the waitlist")).toBeInTheDocument();
    fireEvent.click(button(/^join waitlist$/i));
    expect(sheet().getByText(/Elvin decides who gets it/)).toBeInTheDocument();
    expect(sheet().getByText("Full · 2 on the waitlist")).toBeInTheDocument();
    await act(async () => fireEvent.click(inSheet(/join waitlist/i)));
    expect(toast).toHaveBeenCalledWith({ message: "You're on the waitlist", variant: "info" });
  });
  it("tells a player whose game filled up while they were asking", async () => {
    vi.mocked(bookingClient.requestSpot).mockResolvedValue({ ...SENT, waitlistPosition: 1 });
    render(<DetailView now={NOW} game={game({ viewerLevel: "amateur" })} />);
    fireEvent.click(button(/request spot/i));
    await act(async () => fireEvent.click(inSheet(/send request/i)));
    expect(toast).toHaveBeenCalledWith({ message: "You're on the waitlist", variant: "info" });
  });
  it("shows a player their place, and lets them leave", async () => {
    const waiting = full({
      viewer: viewer({ status: "requested" }),
      waitlist: { count: 3, position: 2 },
    });
    render(<DetailView now={NOW} game={waiting} />);
    expect(screen.getByText("Number 2 of 3.")).toBeInTheDocument();
    fireEvent.click(button(/leave waitlist/i));
    await act(async () => fireEvent.click(inSheet(/leave waitlist/i)));
    expect(bookingClient.act).toHaveBeenCalledWith("p1", "cancel");
    expect(toast).toHaveBeenCalledWith({ message: "You left the waitlist", variant: "warning" });
  });
});

describe("a changed game", () => {
  const change = {
    startsAt: "2026-06-01T15:30:00.000Z",
    endsAt: null,
    place: "Sahil Park",
    at: "2026-05-01T07:00:00.000Z",
  };
  const changed = (over: Partial<Viewer> = {}, rest: Partial<GameDetail> = {}) =>
    game({ viewer: viewer({ status: "approved", change, ...over }), ...rest });

  it("says what it was, and that the spot is still theirs", () => {
    const { rerender } = render(<DetailView now={NOW} game={changed()} />);
    expect(screen.getByRole("heading", { name: "The time changed" })).toBeInTheDocument();
    expect(screen.getByText("It was Mon 1 Jun · 19:30.")).toBeInTheDocument();
    expect(screen.getByText(/You still have your spot/)).toBeInTheDocument();
    expect(screen.queryByText(/It was at/)).toBeNull();

    rerender(
      <DetailView now={NOW} game={changed({ status: "requested" }, { locationText: "Yard" })} />,
    );
    expect(screen.getByRole("heading", { name: "The time and place changed" })).toBeInTheDocument();
    expect(screen.getByText("It was at Sahil Park.")).toBeInTheDocument();
    expect(screen.getByText(/Your request still stands/)).toBeInTheDocument();

    rerender(<DetailView now={NOW} game={changed({ status: "requested" }, { status: "full" })} />);
    expect(screen.getByText(/You're still on the waitlist/)).toBeInTheDocument();
  });
  it("marks the change they saw", async () => {
    render(<DetailView now={NOW} game={changed()} />);
    await act(async () => fireEvent.click(button(/got it/i)));
    expect(bookingClient.seeChange).toHaveBeenCalledWith("p1", change.at);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
  it.each([{ status: "cancelled" }, { started: true }] as const)(
    "is not worth saying any more: %j",
    (over) => {
      render(<DetailView now={NOW} game={changed({}, over)} />);
      expect(screen.queryByRole("button", { name: /got it/i })).toBeNull();
    },
  );
});

describe("the other people in a game", () => {
  const FARID = "0198f1b2-7c3a-7d4e-8f00-00000000000f";
  const roster = [
    { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
    { id: "me", name: "Leyla", picture: "/avatars/any-1.svg" },
    { id: "gone", name: "Deleted account", picture: "/avatars/any-1.svg" },
    { id: FARID, name: "Farid", picture: "/avatars/any-1.svg" },
  ];
  const show = (over: Partial<GameDetail> = {}) =>
    render(<DetailView now={NOW} viewerId="me" game={game({ roster, ...over })} />);
  const block = async () => {
    fireEvent.click(inSheet(/^Block$/));
    await act(async () => fireEvent.click(inSheet(/^Block$/)));
  };

  it("opens the options of another player, not one's own or a deleted account's", () => {
    show();
    fireEvent.click(button(/^Farid$/));
    expect(screen.getByRole("dialog", { name: "Farid" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Leyla|Deleted/ })).toBeNull();
  });
  it("offers nothing without knowing who is looking", () => {
    render(<DetailView now={NOW} game={game({ roster })} />);
    expect(screen.queryByRole("button", { name: /Farid|Report or block/ })).toBeNull();
  });
  it.each([{ participationId: null }, { status: "declined" }, { status: "cancelled" }] as const)(
    "leaves the game whose organizer was blocked (%j)",
    async (was) => {
      show({ viewer: viewer(was) });
      fireEvent.click(button(/^Report or block Elvin$/));
      await block();
      expect(safetyClient.block).toHaveBeenCalledWith("o");
      expect(router.replace).toHaveBeenCalledWith("/app/games");
    },
  );
  it("stays in it with a spot", async () => {
    show({ viewer: viewer({ status: "approved" }) });
    fireEvent.click(button(/^Report or block Elvin$/));
    await block();
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalled();
  });
  it("sends the game along with a report", async () => {
    show();
    fireEvent.click(button(/^Farid$/));
    fireEvent.click(inSheet(/^Report$/));
    fireEvent.click(sheet().getByLabelText("Spam or advertising"));
    await act(async () => fireEvent.click(inSheet(/^Send report$/)));
    expect(safetyClient.report).toHaveBeenCalledWith({
      playerId: FARID,
      gameId: game().id,
      reason: "spam",
      details: "",
    });
  });
  it("shows everyone after the first seven", () => {
    const many = Array.from({ length: 9 }, (_, i) => ({
      id: `u${i}`,
      name: `Player${i}`,
      picture: "/avatars/any-1.svg",
    }));
    show({ roster: many, confirmedCount: 9 });
    fireEvent.click(button(/^\+2/));
    expect(button(/^Player8$/)).toBeInTheDocument();
    expect(screen.queryByText("+2")).toBeNull();
  });
});
