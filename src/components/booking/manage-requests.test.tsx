// src/components/booking/manage-requests.test.tsx
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Suspense, use, useState } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { BookingClientError, bookingClient } from "@/lib/booking/client";
import type { GameDetail, RequestRow } from "@/lib/booking/types";
import { safetyClient } from "@/lib/safety/client";
import { ManageRequests } from "./manage-requests";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/booking/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/booking/client")>()),
  bookingClient: { act: vi.fn() },
}));

vi.mock("@/lib/safety/client", () => ({ safetyClient: { block: vi.fn() } }));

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
beforeEach(() => vi.resetAllMocks());

// a second ahead, so the rows below (stamped after it) are a full two hours old
const NOW = new Date(Date.now() + 1000).toISOString();
const row = (over: Partial<RequestRow>): RequestRow => ({
  id: "r",
  player: { id: "x", name: "Player", picture: "/avatars/any-1.svg" },
  isOrganizer: false,
  status: "requested",
  cancelledBy: null,
  level: null,
  note: null,
  changeUnseen: false,
  requestedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  decidedAt: null,
  ...over,
});
const requests: RequestRow[] = [
  row({
    id: "r1",
    player: { id: "p1", name: "Farid", picture: "/avatars/any-1.svg" },
    level: "advanced",
  }),
  row({ id: "r2", player: { id: "p2", name: "Orxan", picture: "/avatars/any-1.svg" } }),
  row({
    id: "r0",
    player: { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
    isOrganizer: true,
    status: "approved",
  }),
  // a level, so "No level set" stays unique: confirmed rows show levels too (artboard)
  row({
    id: "r3",
    player: { id: "p3", name: "Aydan", picture: "/avatars/any-1.svg" },
    status: "approved",
    level: "amateur",
  }),
];
const game = (over: Partial<GameDetail> = {}): GameDetail => ({
  id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
  sport: "football",
  title: "Tuesday Pickup",
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: null,
  venue: null,
  city: null,
  point: null,
  googlePlace: null,
  skillLevel: null,
  capacity: 14,
  confirmedCount: 8,
  spotsLeft: 6,
  status: "open",
  started: false,
  organizer: { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
  going: [],
  pendingCount: 2,
  notes: null,
  roster: [],
  viewerLevel: null,
  waitlist: null,
  viewer: {
    role: "organizer",
    participationId: "r0",
    status: "approved",
    cancelledBy: null,
    change: null,
  },
  ...over,
});
const screenFor = (g: GameDetail = game(), rows: RequestRow[] = requests) => (
  <ManageRequests game={g} requests={rows} now={NOW} />
);

describe("ManageRequests", () => {
  it("shows a player's note, before and after approval, and nothing without one", () => {
    const { container } = render(
      screenFor(game(), [
        row({
          id: "r1",
          player: { id: "p1", name: "Farid", picture: "/avatars/any-1.svg" },
          note: "I play in goal",
        }),
        row({ id: "r2", player: { id: "p2", name: "Orxan", picture: "/avatars/any-1.svg" } }),
        row({
          id: "r3",
          player: { id: "p3", name: "Aydan", picture: "/avatars/any-1.svg" },
          status: "approved",
          note: "At 20:00",
        }),
      ]),
    );
    expect(screen.getByText("I play in goal")).toBeInTheDocument();
    expect(screen.getByText("At 20:00")).toBeInTheDocument();
    expect(container.querySelectorAll(".v1-req-note")).toHaveLength(2);
  });
  it("shows levels and blocks approvals when the game is full", () => {
    render(screenFor(game({ status: "full", spotsLeft: 0, confirmedCount: 14 })));
    expect(screen.getByText(/14 of 14/)).toBeInTheDocument();
    expect(screen.getByText("No level set")).toBeInTheDocument();
    for (const b of screen.getAllByRole("button", { name: /approve/i })) expect(b).toBeDisabled();
    expect(screen.getByRole("heading", { name: "Waitlist (2)" })).toBeInTheDocument();
    expect(screen.getByText("Number 1")).toBeInTheDocument();
    expect(screen.getByText("Number 2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add spots" })).toHaveAttribute(
      "href",
      `/app/games/${game().id}/edit`,
    );
    expect(screen.getAllByRole("button", { name: /remove/i })).toHaveLength(1);
    // only approving waits for a free spot
    for (const b of screen.getAllByRole("button", { name: /^(decline|remove) /i }))
      expect(b).toBeEnabled();
    expect(screen.getByText("Organizer")).toBeInTheDocument();
  });
  it("names the players who haven't seen a change, while it matters", () => {
    const list = requests.map((r) => ({ ...r, changeUnseen: r.id === "r1" }));
    const { rerender } = render(screenFor(game(), list));
    expect(screen.getAllByText("Hasn't seen the change")).toHaveLength(1);
    rerender(screenFor(game({ started: true }), list));
    expect(screen.queryByText("Hasn't seen the change")).toBeNull();
  });
  it("is read only once the game has started", () => {
    const { rerender } = render(screenFor(game({ started: true, startsAt: NOW })));
    expect(screen.getByText("This game has started")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /approve|decline|remove/i })).toBeNull();
    // nothing reads as still open
    expect(screen.queryByText("Open")).toBeNull();
    expect(screen.queryByText(/spots left/)).toBeNull();
    rerender(screenFor(game({ started: true }), requests.slice(2))); // months ago
    expect(screen.getByText("This game is over")).toBeInTheDocument();
    expect(screen.getByText("Requests are closed.")).toBeInTheDocument();
    expect(screen.queryByText("Players who request a spot appear here.")).toBeNull();
  });
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const sheet = () => within(screen.getByRole("dialog"));
const inSheet = (name: RegExp) => sheet().getByRole("button", { name });
const actions = () => screen.getAllByRole("button", { name: /^(approv|declin|remove )/i });
const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((ok) => (resolve = ok));
  return { promise, resolve };
};
const GENERIC = { message: "Something went wrong. Try again.", variant: "error" };

describe("ManageRequests content", () => {
  it("heads the screen, sums up the game and lists the organizer first", () => {
    render(screenFor());
    expect(screen.getByRole("heading", { level: 1, name: "Manage requests" })).toBeInTheDocument();
    expect(screen.getByText("Tuesday Pickup · Tue 2 Jun · 19:30")).toBeInTheDocument();
    expect(screen.getByText(/8 of 14/)).toBeInTheDocument();
    expect(screen.getByText("6 spots left", { selector: ".v1-sumcard-sub" })).toBeInTheDocument();
    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pending requests (2)" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Confirmed (8)" })).toBeInTheDocument();
    const names = [...document.querySelectorAll(".v1-conf .v1-req-name")];
    expect(names.map((n) => n.textContent)).toEqual(["Elvin", "Aydan"]);
    expect(screen.getAllByText("Asked 2 h ago")).toHaveLength(2);
  });
  it("says how long ago against the server's now", () => {
    const rows = [row({ requestedAt: "2026-06-01T10:00:00.000Z" })];
    render(<ManageRequests game={game()} requests={rows} now="2026-06-01T10:05:00.000Z" />);
    expect(screen.getByText("Asked 5 min ago")).toBeInTheDocument();
  });
  it.each([
    [8, "No pending requests"],
    [1, "No requests yet"], // only the organizer
  ])("with %i confirmed and nothing pending says %s", (confirmedCount, title) => {
    render(screenFor(game({ confirmedCount }), requests.slice(2)));
    expect(screen.getByRole("heading", { name: "Pending requests (0)" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByText("Players who request a spot appear here.")).toBeInTheDocument();
  });
  it("is read only once the game is cancelled", () => {
    render(screenFor(game({ status: "cancelled" })));
    expect(screen.getByText("You cancelled this game")).toBeInTheDocument();
    expect(screen.getByText("Requests are closed and the roster is final.")).toBeInTheDocument();
    expect(screen.getAllByText("Pending")).toHaveLength(2);
    expect(screen.queryByText(/spots left/)).toBeNull();
    expect(screen.queryByRole("button", { name: /approve|decline|remove/i })).toBeNull();
  });
});

describe("ManageRequests writes", () => {
  it.each([
    ["Approve Farid", "approve", { message: "Player approved", variant: "success" }],
    ["Decline Farid", "decline", { message: "Request declined", variant: "warning" }],
  ] as const)("%s", async (name, action, done) => {
    render(screenFor());
    await act(async () => fireEvent.click(button(name)));
    expect(bookingClient.act).toHaveBeenCalledWith("r1", action);
    expect(toast).toHaveBeenCalledWith(done);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
  it("asks before removing, then removes and closes the sheet", async () => {
    render(screenFor());
    fireEvent.click(button("Remove Aydan"));
    expect(sheet().getByText("Remove Aydan from this game?")).toBeInTheDocument();
    expect(bookingClient.act).not.toHaveBeenCalled();
    fireEvent.click(inSheet(/remove player/i));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bookingClient.act).toHaveBeenCalledWith("r3", "remove");
    expect(toast).toHaveBeenCalledWith({ message: "Player removed", variant: "error" });
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
  it("keeps the player when the keep button is used", () => {
    render(screenFor());
    fireEvent.click(button("Remove Aydan"));
    fireEvent.click(inSheet(/^keep$/i));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(bookingClient.act).not.toHaveBeenCalled();
  });
  it("sends once and holds every action while in flight", async () => {
    const write = deferred();
    vi.mocked(bookingClient.act).mockReturnValue(write.promise as never);
    render(screenFor());
    fireEvent.click(button("Approve Farid"));
    fireEvent.click(button("Approving Farid"));
    expect(button("Approving Farid")).toHaveTextContent("Approving");
    expect(actions()).toHaveLength(5);
    for (const b of actions()) expect(b).toBeDisabled();
    await act(async () => write.resolve());
    expect(bookingClient.act).toHaveBeenCalledTimes(1);
    for (const b of actions()) expect(b).toBeEnabled();
  });
  it.each([
    [new TypeError("Failed to fetch"), GENERIC, 0],
    [
      new BookingClientError("GAME_FULL", 409, "This game is full."),
      { message: "This game is full.", variant: "error" },
      1,
    ],
  ])("toasts a failed approval and re-enables (%#)", async (error, message, refreshes) => {
    vi.mocked(bookingClient.act).mockRejectedValue(error);
    render(screenFor());
    await act(async () => fireEvent.click(button("Approve Farid")));
    expect(toast).toHaveBeenCalledWith(message);
    expect(router.refresh).toHaveBeenCalledTimes(refreshes);
    expect(button("Approve Farid")).toBeEnabled();
  });
  it("closes the sheet on an offline removal without refreshing", async () => {
    vi.mocked(bookingClient.act).mockRejectedValue(new TypeError("Failed to fetch"));
    render(screenFor());
    fireEvent.click(button("Remove Aydan"));
    fireEvent.click(inSheet(/remove player/i));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(toast).toHaveBeenCalledWith(GENERIC);
    expect(router.refresh).not.toHaveBeenCalled();
  });
});

// The page data arrives later than router.refresh() returns: a suspending update made
// inside a transition keeps the old screen up, as the app router does.
let landRefresh: () => void;
function SlowRefresh() {
  const [data, setData] = useState<Promise<void> | null>(null);
  router.refresh.mockImplementation(() =>
    setData(new Promise<void>((resolve) => (landRefresh = resolve))),
  );
  return (
    <Suspense>
      <Arrival data={data} />
      {screenFor()}
    </Suspense>
  );
}
function Arrival({ data }: { data: Promise<void> | null }) {
  if (data) use(data);
  return null;
}

describe("after a write", () => {
  it("holds every action until the refreshed page lands", async () => {
    render(<SlowRefresh />);
    await act(async () => fireEvent.click(button("Approve Farid")));
    expect(button("Approving Farid")).toBeDisabled();
    for (const b of actions()) expect(b).toBeDisabled();
    await act(async () => landRefresh());
    for (const b of actions()) expect(b).toBeEnabled();
  });
});

// Holds the old rows until the refresh lands, then shows the new ones.
function RefreshTo({ rows, after }: { rows: RequestRow[]; after: RequestRow[] }) {
  const [data, setData] = useState<Promise<RequestRow[]> | null>(null);
  router.refresh.mockImplementation(() =>
    setData(new Promise((resolve) => (landRefresh = () => resolve(after)))),
  );
  return (
    <Suspense>
      <Arrived data={data} rows={rows} />
    </Suspense>
  );
}
function Arrived({ data, rows }: { data: Promise<RequestRow[]> | null; rows: RequestRow[] }) {
  return screenFor(game(), data ? use(data) : rows);
}

describe("focus after a write", () => {
  const without = (id: string) => requests.filter((r) => r.id !== id);
  const heading = (name: RegExp) => screen.getByRole("heading", { name });
  async function press(el: HTMLElement) {
    el.focus();
    await act(async () => fireEvent.click(el));
  }

  it.each(["Approve Farid", "Decline Farid"])("%s lands on Pending requests", async (name) => {
    render(<RefreshTo rows={requests} after={without("r1")} />);
    await press(button(name));
    await act(async () => landRefresh());
    expect(heading(/^pending requests/i)).toHaveFocus();
  });
  it("lands on Confirmed after a removal", async () => {
    render(<RefreshTo rows={requests} after={without("r3")} />);
    await press(button("Remove Aydan"));
    await press(inSheet(/remove player/i));
    await act(async () => landRefresh());
    expect(heading(/^confirmed/i)).toHaveFocus();
  });
  it("lands on Pending requests when the server refuses", async () => {
    vi.mocked(bookingClient.act).mockRejectedValue(
      new BookingClientError("GAME_FULL", 409, "This game is full."),
    );
    render(<RefreshTo rows={requests} after={without("r1")} />);
    await press(button("Approve Farid"));
    await act(async () => landRefresh());
    expect(heading(/^pending requests/i)).toHaveFocus();
  });
  it("returns to the button when nothing was sent", async () => {
    vi.mocked(bookingClient.act).mockRejectedValue(new TypeError("Failed to fetch"));
    render(screenFor());
    await press(button("Approve Farid"));
    expect(button("Approve Farid")).toHaveFocus();
  });
  it("leaves focus alone when the user has moved on", async () => {
    render(<RefreshTo rows={requests} after={without("r1")} />);
    await press(button("Approve Farid"));
    const back = screen.getByRole("link", { name: "Back" });
    back.focus();
    await act(async () => landRefresh());
    expect(back).toHaveFocus();
  });
});

describe("ManageRequests, the options of a player", () => {
  it("offers them for everyone but the organizer and a deleted account", () => {
    const gone = row({
      id: "r4",
      player: { id: "p4", name: "Deleted account", picture: "/avatars/any-1.svg" },
    });
    render(screenFor(game(), [...requests, gone]));
    const names = screen
      .getAllByRole("button", { name: /^Report or block / })
      .map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(["Farid", "Orxan", "Aydan"].map((n) => `Report or block ${n}`));
  });
  it("shows the list again after a block, since that player lost their place", async () => {
    render(screenFor());
    fireEvent.click(button("Report or block Farid"));
    fireEvent.click(inSheet(/^Block$/));
    await act(async () => fireEvent.click(inSheet(/^Block$/)));
    expect(safetyClient.block).toHaveBeenCalledWith("p1");
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
});
